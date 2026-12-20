import { Platform } from 'react-native';
import { create } from 'zustand';
import { authApi } from '@/api/authApi';
import { normalizeApiError, registerForceLogoutHandler } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { clearNativeGoogleSession, signInWithNativeGoogle } from '@/utils/nativeGoogleAuth';
import { cancelAllScheduledNotifications, unregisterDevicePushToken } from '@/utils/notifications';
import { getHasSeenIntro, setHasSeenIntro } from '@/utils/onboardingPrefs';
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
  hasSeenIntro: false,

  bootstrap: async () => {
    await usePreferencesStore.getState().loadLocal();
    try {
      const [accessToken, refreshToken, seenIntro] = await Promise.all([
        getAccessToken(),
        getRefreshToken(),
        getHasSeenIntro(),
      ]);

      if (!accessToken && !refreshToken) {
        set({
          user: null,
          profile: null,
          status: 'signedOut',
          hasSeenIntro: seenIntro,
          isBootstrapped: true,
        });
        return;
      }

      const data = await authApi.getMe();
      usePreferencesStore.getState().hydrateFromProfile(data.profile);
      set({
        user: data.user,
        profile: data.profile,
        status: deriveStatus(data.profile),
        hasSeenIntro: seenIntro,
        isBootstrapped: true,
      });
    } catch {
      await clearTokens();
      queryClient.clear();
      const seenIntro = await getHasSeenIntro();
      set({
        user: null,
        profile: null,
        status: 'signedOut',
        hasSeenIntro: seenIntro,
        isBootstrapped: true,
      });
    }
  },

  markIntroSeen: async () => {
    await setHasSeenIntro(true);
    set({ hasSeenIntro: true });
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
      usePreferencesStore.getState().hydrateFromProfile(data.profile);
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
      await unregisterDevicePushToken();
      await cancelAllScheduledNotifications();
      const refreshToken = await getRefreshToken();
      if (refreshToken) {
        await authApi.logout({ refreshToken }).catch(() => {});
      }
    } finally {
      await clearTokens();
      await clearNativeGoogleSession();
      await usePreferencesStore.getState().resetPreferences();
      queryClient.clear();
      set({ user: null, profile: null, status: 'signedOut' });
    }
  },

  refreshMe: async () => {
    const data = await authApi.getMe();
    usePreferencesStore.getState().hydrateFromProfile(data.profile);
    set({
      user: data.user,
      profile: data.profile,
      status: deriveStatus(data.profile),
    });
    return data;
  },

  setUser: (user) => {
    set({ user });
  },

  setProfile: (profile) => {
    usePreferencesStore.getState().hydrateFromProfile(profile);
    set({
      profile,
      status: deriveStatus(profile),
    });
  },

  forceSignOut: () => {
    unregisterDevicePushToken().catch(() => {});
    cancelAllScheduledNotifications().catch(() => {});
    usePreferencesStore.getState().resetPreferences().catch(() => {});
    queryClient.clear();
    set({ user: null, profile: null, status: 'signedOut' });
  },

  startGoogleAuth: async () => {
    try {
      const cfg = await authApi.getGoogleConfig().catch(() => null);
      const webClientId = (
        process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
        cfg?.webClientId ||
        ''
      ).trim();

      const result = await signInWithNativeGoogle(webClientId);
      if (result.cancelled || !result.idToken) {
        return { cancelled: true };
      }

      const data = await authApi.googleLogin({
        idToken: result.idToken,
        deviceInfo: getDeviceInfo(),
      });

      await saveTokens(data.tokens);
      set({
        user: data.user,
        profile: data.profile,
        status: deriveStatus(data.profile),
        isBootstrapped: true,
      });
      return { cancelled: false, data };
    } catch (err) {
      if (
        err?.code === 'GOOGLE_AUTH_NOT_CONFIGURED' ||
        err?.code === 'REBUILD_REQUIRED' ||
        err?.code === 'UNSUPPORTED_PLATFORM' ||
        err?.code === 'GOOGLE_NO_ID_TOKEN' ||
        err?.code === 'IN_PROGRESS' ||
        err?.code === 'PLAY_SERVICES'
      ) {
        throw err;
      }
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
