import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { authApi } from '@/api/authApi';
import { HOST_URL, normalizeApiError, registerForceLogoutHandler } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from '@/utils/tokenStorage';

function deriveStatus(profile) {
  if (!profile) return 'onboarding';
  const done =
    profile.onboardingStatus === 'completed' || profile.onboardingStatus === 'skipped';
  return done ? 'signedIn' : 'onboarding';
}

function getDeviceInfo() {
  return {
    platform: Platform.OS,
    version: String(Platform.Version),
  };
}

/**
 * Global authentication store backed by expo-secure-store and Axios silent refresh.
 */
export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  status: 'loading',
  isBootstrapped: false,

  bootstrap: async () => {
    try {
      const [accessToken, refreshToken] = await Promise.all([
        getAccessToken(),
        getRefreshToken(),
      ]);

      if (!accessToken && !refreshToken) {
        set({ user: null, profile: null, status: 'signedOut', isBootstrapped: true });
        return;
      }

      const data = await authApi.getMe();
      set({
        user: data.user,
        profile: data.profile,
        status: deriveStatus(data.profile),
        isBootstrapped: true,
      });
    } catch {
      await clearTokens();
      queryClient.clear();
      set({ user: null, profile: null, status: 'signedOut', isBootstrapped: true });
    }
  },

  signUp: async ({ name, email, password }) => {
    try {
      const data = await authApi.signup({
        name,
        email,
        password,
        deviceInfo: getDeviceInfo(),
      });
      await saveTokens(data.tokens);
      set({
        user: data.user,
        profile: data.profile,
        status: deriveStatus(data.profile),
        isBootstrapped: true,
      });
      return data;
    } catch (err) {
      throw normalizeApiError(err);
    }
  },

  logIn: async ({ email, password }) => {
    try {
      const data = await authApi.login({
        email,
        password,
        deviceInfo: getDeviceInfo(),
      });
      await saveTokens(data.tokens);
      set({
        user: data.user,
        profile: data.profile,
        status: deriveStatus(data.profile),
        isBootstrapped: true,
      });
      return data;
    } catch (err) {
      throw normalizeApiError(err);
    }
  },

  logOut: async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (refreshToken) {
        await authApi.logout({ refreshToken }).catch(() => {});
      }
    } finally {
      await clearTokens();
      queryClient.clear();
      set({ user: null, profile: null, status: 'signedOut' });
    }
  },

  refreshMe: async () => {
    const data = await authApi.getMe();
    set({
      user: data.user,
      profile: data.profile,
      status: deriveStatus(data.profile),
    });
    return data;
  },

  setProfile: (profile) => {
    set({
      profile,
      status: deriveStatus(profile),
    });
  },

  forceSignOut: () => {
    queryClient.clear();
    set({ user: null, profile: null, status: 'signedOut' });
  },

  startGoogleAuth: async () => {
    try {
      const cfg = await authApi.getGoogleConfig().catch(() => null);
      const supabaseUrl = (
        process.env.EXPO_PUBLIC_SUPABASE_URL ||
        cfg?.supabaseUrl ||
        ''
      ).replace(/\/$/, '');

      const redirectUri = Linking.createURL('auth/google');

      if (supabaseUrl) {
        const authorizeUrl =
          `${supabaseUrl}/auth/v1/authorize` +
          `?provider=google` +
          `&redirect_to=${encodeURIComponent(redirectUri)}` +
          `&prompt=select_account`;
        await Linking.openURL(authorizeUrl);
        return;
      }

      if (!cfg?.configured) {
        throw {
          code: 'GOOGLE_AUTH_NOT_CONFIGURED',
          message: 'Configure Supabase or Google OAuth credentials in .env to enable Google Sign-In.',
        };
      }

      const authUrl = `${HOST_URL}/api/v1/auth/google/start?redirect=${encodeURIComponent(redirectUri)}`;
      await Linking.openURL(authUrl);
    } catch (err) {
      if (err?.code === 'GOOGLE_AUTH_NOT_CONFIGURED') throw err;
      throw normalizeApiError(err);
    }
  },

  completeSupabaseGoogleAuth: async ({ supabaseAccessToken }) => {
    try {
      const data = await authApi.googleLogin({
        supabaseAccessToken,
        deviceInfo: getDeviceInfo(),
      });
      await saveTokens(data.tokens);
      set({
        user: data.user,
        profile: data.profile,
        status: deriveStatus(data.profile),
        isBootstrapped: true,
      });
      return data;
    } catch (err) {
      throw normalizeApiError(err);
    }
  },

  completeOAuthTokens: async ({ accessToken, refreshToken }) => {
    await saveTokens({ accessToken, refreshToken });
    const data = await authApi.getMe();
    set({
      user: data.user,
      profile: data.profile,
      status: deriveStatus(data.profile),
      isBootstrapped: true,
    });
    return data;
  },
}));

registerForceLogoutHandler(() => {
  useAuthStore.getState().forceSignOut();
});
