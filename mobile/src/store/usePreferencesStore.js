import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const STORAGE_KEY = '@nemo/appearance_prefs_v1';

const DEFAULT_PREFS = {
  themePreference: 'light',
  hapticsEnabled: true,
  reduceMotion: false,
  nemoVoiceEnabled: true,
  avatarExpression: 'happy',
};

function persistLocal(next) {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

/**
 * Persisted local + profile-synced UI, haptics, reduced-motion, voice, and avatar preferences.
 */
export const usePreferencesStore = create((set, get) => ({
  ...DEFAULT_PREFS,

  loadLocal: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        set((state) => ({ ...state, ...parsed }));
      }
    } catch {
      // Ignore storage read errors
    }
  },

  hydrateFromProfile: (profile) => {
    if (!profile) return;
    const next = {
      themePreference: profile.themePreference || get().themePreference || 'light',
      hapticsEnabled:
        profile.hapticsEnabled !== undefined ? Boolean(profile.hapticsEnabled) : get().hapticsEnabled,
      reduceMotion:
        profile.reduceMotion !== undefined ? Boolean(profile.reduceMotion) : get().reduceMotion,
      nemoVoiceEnabled:
        profile.nemoVoiceEnabled !== undefined
          ? Boolean(profile.nemoVoiceEnabled)
          : get().nemoVoiceEnabled,
      avatarExpression: profile.avatarExpression || get().avatarExpression || 'happy',
    };
    set(next);
    persistLocal(next);
  },

  updatePrefs: (patch) => {
    set((state) => {
      const next = {
        themePreference: patch.themePreference ?? state.themePreference,
        hapticsEnabled: patch.hapticsEnabled ?? state.hapticsEnabled,
        reduceMotion: patch.reduceMotion ?? state.reduceMotion,
        nemoVoiceEnabled: patch.nemoVoiceEnabled ?? state.nemoVoiceEnabled,
        avatarExpression: patch.avatarExpression ?? state.avatarExpression,
      };
      persistLocal(next);
      return next;
    });
  },

  resetPreferences: async () => {
    set(DEFAULT_PREFS);
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  },
}));
