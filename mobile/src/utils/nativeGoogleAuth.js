import { Platform, TurboModuleRegistry } from 'react-native';

let configuredClientId = null;

/**
 * Safely check whether the native RNGoogleSignin TurboModule is compiled in the current binary.
 * Prevents app startup crashes on older dev-client builds prior to rebuilding.
 */
export function isNativeGoogleSignInAvailable() {
  if (Platform.OS === 'web') return false;
  return Boolean(TurboModuleRegistry.get('RNGoogleSignin'));
}

/**
 * Best-effort clear of cached native Google account selection.
 */
export async function clearNativeGoogleSession() {
  if (!isNativeGoogleSignInAvailable()) return;
  try {
    const { GoogleSignin } = require('@react-native-google-signin/google-signin');
    await GoogleSignin.signOut();
  } catch {
    // Ignore if not configured or already signed out
  }
}

/**
 * Launch the native in-app Google Account Picker sheet and return an ID token.
 * Returns `{ cancelled: true }` if user dismissed the sheet.
 * @param {string} webClientId
 */
export async function signInWithNativeGoogle(webClientId) {
  if (Platform.OS === 'web') {
    throw {
      code: 'UNSUPPORTED_PLATFORM',
      message: 'Native Google Sign-In is available on the Android / iOS mobile app.',
    };
  }

  if (!isNativeGoogleSignInAvailable()) {
    throw {
      code: 'REBUILD_REQUIRED',
      message:
        'Rebuild your EAS dev APK once (eas build --profile development --platform android) to enable native in-app Google Sign-In.',
    };
  }

  if (!webClientId) {
    throw {
      code: 'GOOGLE_AUTH_NOT_CONFIGURED',
      message: 'Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in mobile/.env to enable native Google Sign-In.',
    };
  }

  const {
    GoogleSignin,
    isCancelledResponse,
    isErrorWithCode,
    isSuccessResponse,
    statusCodes,
  } = require('@react-native-google-signin/google-signin');

  if (configuredClientId !== webClientId) {
    GoogleSignin.configure({
      webClientId,
      offlineAccess: false,
    });
    configuredClientId = webClientId;
  }

  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  // Clear cached Google account selection so the Gmail account picker shows on every click
  await GoogleSignin.signOut().catch(() => {});

  try {
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) {
      return { cancelled: true, idToken: null };
    }
    if (isSuccessResponse(response) && response.data?.idToken) {
      return { cancelled: false, idToken: response.data.idToken };
    }
    throw {
      code: 'GOOGLE_NO_ID_TOKEN',
      message: 'Google did not return an ID token. Verify your Web Client ID and Android SHA-1 in Google Cloud Console.',
    };
  } catch (err) {
    if (isErrorWithCode(err)) {
      if (err.code === statusCodes.SIGN_IN_CANCELLED) {
        return { cancelled: true, idToken: null };
      }
      if (err.code === statusCodes.IN_PROGRESS) {
        throw { code: 'IN_PROGRESS', message: 'Google Sign-In is already in progress.' };
      }
      if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw { code: 'PLAY_SERVICES', message: 'Google Play Services is unavailable or outdated.' };
      }
    }
    throw err;
  }
}
