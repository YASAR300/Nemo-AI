import axios from 'axios';

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Normalize an API or network error into a predictable shape.
 * @param {unknown} error
 * @returns {{ code: string, message: string, details: unknown }}
 */
export function normalizeApiError(error) {
  if (axios.isAxiosError(error)) {
    const serverError = error.response?.data?.error;
    if (serverError && typeof serverError === 'object') {
      return {
        code: serverError.code || 'API_ERROR',
        message: serverError.message || 'Something went wrong',
        details: serverError.details ?? null,
      };
    }
    if (error.code === 'ECONNABORTED') {
      return { code: 'TIMEOUT', message: 'Request timed out. Please try again.', details: null };
    }
    if (!error.response) {
      return {
        code: 'NETWORK_ERROR',
        message: 'Could not reach the Nemo server. Check your connection.',
        details: null,
      };
    }
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: error instanceof Error ? error.message : 'Unexpected error occurred',
    details: null,
  };
}

/**
 * Fetch API server health status.
 * @returns {Promise<{ status: string, ok: boolean, service: string, database: string }>}
 */
export async function fetchHealth() {
  const response = await apiClient.get('/health');
  return response.data;
}
