import AsyncStorage from '@react-native-async-storage/async-storage';

const INTRO_SEEN_KEY = '@nemo/intro_seen_v1';

/**
 * Returns whether the user has already seen or skipped the first-launch intro carousel.
 * @returns {Promise<boolean>}
 */
export async function getHasSeenIntro() {
  try {
    const val = await AsyncStorage.getItem(INTRO_SEEN_KEY);
    return val === 'true';
  } catch {
    return false;
  }
}

/**
 * Persists that the user has completed or skipped the first-launch intro carousel.
 * @param {boolean} [seen=true]
 */
export async function setHasSeenIntro(seen = true) {
  try {
    if (seen) {
      await AsyncStorage.setItem(INTRO_SEEN_KEY, 'true');
    } else {
      await AsyncStorage.removeItem(INTRO_SEEN_KEY);
    }
  } catch {
    // Non-fatal storage failure
  }
}
