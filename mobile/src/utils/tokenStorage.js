import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_KEY = 'nemo_access_token';
const REFRESH_KEY = 'nemo_refresh_token';
const SESSION_CACHE_KEY = '@nemo/cached_session_v1';

let memoryAccessToken = null;
let memoryRefreshToken = null;

async function setItem(key, value) {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key) {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
    return null;
  }
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key) {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

/**
 * Persist access and refresh tokens exclusively in expo-secure-store on native devices.
 * @param {{ accessToken: string, refreshToken: string }} tokens
 */
export async function saveTokens({ accessToken, refreshToken }) {
  memoryAccessToken = accessToken || null;
  memoryRefreshToken = refreshToken || null;
  await Promise.all([
    accessToken ? setItem(ACCESS_KEY, accessToken) : deleteItem(ACCESS_KEY),
    refreshToken ? setItem(REFRESH_KEY, refreshToken) : deleteItem(REFRESH_KEY),
  ]);
}

export async function getAccessToken() {
  if (memoryAccessToken) return memoryAccessToken;
  const stored = await getItem(ACCESS_KEY);
  memoryAccessToken = stored || null;
  return memoryAccessToken;
}

export async function getRefreshToken() {
  if (memoryRefreshToken) return memoryRefreshToken;
  const stored = await getItem(REFRESH_KEY);
  memoryRefreshToken = stored || null;
  return memoryRefreshToken;
}

export async function clearTokens() {
  memoryAccessToken = null;
  memoryRefreshToken = null;
  await Promise.all([
    deleteItem(ACCESS_KEY),
    deleteItem(REFRESH_KEY),
    AsyncStorage.removeItem(SESSION_CACHE_KEY).catch(() => {}),
  ]);
}

export async function saveCachedSession(session) {
  try {
    if (!session?.user) return;
    await AsyncStorage.setItem(
      SESSION_CACHE_KEY,
      JSON.stringify({ user: session.user, profile: session.profile || null })
    );
  } catch {
    // Non-critical cache
  }
}

export async function getCachedSession() {
  try {
    const raw = await AsyncStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.user ? parsed : null;
  } catch {
    return null;
  }
}
