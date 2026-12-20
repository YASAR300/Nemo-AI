import NetInfo from '@react-native-community/netinfo';
import axios from 'axios';
import Constants from 'expo-constants';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from '@/utils/tokenStorage';

const RENDER_FALLBACK_URL = 'https://nemo-ai-62uv.onrender.com';

function resolveDevHostUrl() {
  const configured = (
    process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? 'http://localhost:4000' : RENDER_FALLBACK_URL)
  ).replace(/\/$/, '');
  if (!__DEV__) return configured;
  try {
    const rawHostUri =
      Constants.expoConfig?.hostUri ||
      Constants.manifest2?.extra?.expoGo?.debuggerHost ||
      Constants.manifest?.debuggerHost ||
      '';
    const metroHost = String(rawHostUri).split(':')[0];
    if (metroHost && /^(\d{1,3}\.){3}\d{1,3}$/.test(metroHost) && configured.startsWith('http://')) {
      const parsed = new URL(configured);
      const port = parsed.port || '4000';
      return `http://${metroHost}:${port}`;
    }
  } catch {
    // Fallback to configured EXPO_PUBLIC_API_URL
  }
  return configured;
}

export const HOST_URL = resolveDevHostUrl();
export const API_BASE_URL = `${HOST_URL}/api/v1`;

/**
 * Unwrap an Axios response promise and normalize any thrown API error cleanly.
 */
export async function unwrapResponse(promise) {
  try {
    const res = await promise;
    return res.data;
  } catch (err) {
    throw normalizeApiError(err);
  }
}

const USER_FRIENDLY_ERRORS = {
  EMAIL_TAKEN: 'That email is already registered. Try logging in instead.',
  INVALID_CREDENTIALS: 'Email or password is incorrect.',
  WEAK_PASSWORD: 'Use at least 8 characters with both letters and numbers.',
  TOKEN_EXPIRED: 'Your session expired. Please sign in again.',
  TOKEN_REUSE_DETECTED: 'For your security, please sign in again.',
  INVALID_TOKEN: 'Your session is invalid. Please sign in again.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  VALIDATION_ERROR: 'Please check your details and try again.',
  OFFLINE: 'You are offline. Reconnect to continue.',
  TIMEOUT: 'The server took too long to respond. Please try again.',
  NETWORK_ERROR: 'Could not reach the Nemo server. Check your connection.',
};

let onForceLogout = null;
let refreshPromise = null;

/**
 * Register a callback invoked when silent token refresh fails and the user must sign out.
 * @param {() => void} handler
 */
export function registerForceLogoutHandler(handler) {
  onForceLogout = handler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const rawClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

async function performSingleFlightRefresh() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) {
      throw new Error('NO_REFRESH_TOKEN');
    }

    const res = await rawClient.post('/auth/refresh', { refreshToken });
    const tokens = res.data?.tokens;
    if (!tokens?.accessToken || !tokens?.refreshToken) {
      throw new Error('INVALID_REFRESH_RESPONSE');
    }

    await saveTokens(tokens);
    return tokens.accessToken;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

apiClient.interceptors.request.use(async (config) => {
  const netState = await NetInfo.fetch().catch(() => null);
  if (netState && netState.isConnected === false) {
    const offlineErr = new axios.AxiosError(
      USER_FRIENDLY_ERRORS.OFFLINE,
      'OFFLINE',
      config
    );
    return Promise.reject(offlineErr);
  }

  const accessToken = await getAccessToken();
  if (accessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

function isExplicitAuthFailure(err) {
  const status = err?.response?.status ?? err?.status ?? null;
  const code = err?.response?.data?.error?.code || err?.code || '';
  const msg = err?.message || '';
  if (status === 401 || status === 403) return true;
  if (msg === 'NO_REFRESH_TOKEN' || msg === 'INVALID_REFRESH_RESPONSE') return true;
  return [
    'TOKEN_EXPIRED',
    'TOKEN_REUSE_DETECTED',
    'INVALID_TOKEN',
    'USER_NOT_FOUND',
  ].includes(code);
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;
    const url = originalRequest?.url || '';

    const isAuthPublicRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/signup') ||
      url.includes('/auth/refresh');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthPublicRoute) {
      originalRequest._retry = true;
      try {
        const nextAccessToken = await performSingleFlightRefresh();
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshErr) {
        if (isExplicitAuthFailure(refreshErr)) {
          await clearTokens();
          onForceLogout?.();
        }
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Normalize an Axios, offline, or runtime error into a user-friendly object.
 * @param {unknown} error
 * @returns {{ code: string, message: string, details: unknown, status: number | null }}
 */
export function normalizeApiError(error) {
  if (error && typeof error === 'object' && error.code === 'OFFLINE') {
    return {
      code: 'OFFLINE',
      message: USER_FRIENDLY_ERRORS.OFFLINE,
      details: null,
      status: null,
    };
  }

  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const serverError = error.response?.data?.error;

    if (serverError && typeof serverError === 'object') {
      const code = serverError.code || 'API_ERROR';
      return {
        code,
        message: serverError.message || USER_FRIENDLY_ERRORS[code] || 'Something went wrong.',
        details: serverError.details ?? null,
        status,
      };
    }

    if (error.code === 'ECONNABORTED') {
      return {
        code: 'TIMEOUT',
        message: USER_FRIENDLY_ERRORS.TIMEOUT,
        details: null,
        status,
      };
    }

    if (!error.response) {
      return {
        code: 'NETWORK_ERROR',
        message: USER_FRIENDLY_ERRORS.NETWORK_ERROR,
        details: null,
        status: null,
      };
    }
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: error instanceof Error ? error.message : 'Unexpected error occurred.',
    details: null,
    status: null,
  };
}

/**
 * Fetch root API server health status (outside /api/v1).
 * @returns {Promise<{ status: string, ok: boolean, service: string, database: string }>}
 */
export async function fetchHealth() {
  const response = await axios.get(`${HOST_URL}/health`, { timeout: 10000 });
  return response.data;
}
