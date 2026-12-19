import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export function isSpeechRecognitionAvailable() {
  if (Platform.OS === 'web') return false;
  return Boolean(requireOptionalNativeModule('ExpoSpeechRecognition'));
}

export function isTextToSpeechAvailable() {
  if (Platform.OS === 'web') return true;
  return Boolean(requireOptionalNativeModule('ExpoSpeech'));
}

export function getSpeechRecognitionModule() {
  if (!isSpeechRecognitionAvailable()) return null;
  try {
    return require('expo-speech-recognition').ExpoSpeechRecognitionModule;
  } catch {
    return null;
  }
}

function getSpeechModule() {
  if (!isTextToSpeechAvailable()) return null;
  try {
    return require('expo-speech');
  } catch {
    return null;
  }
}

/**
 * Request microphone & OS speech recognition permissions safely.
 */
export async function requestVoicePermissions() {
  const mod = getSpeechRecognitionModule();
  if (!mod) {
    return { granted: false, unavailable: true, canAskAgain: false };
  }
  try {
    const res = await mod.requestPermissionsAsync();
    return {
      granted: Boolean(res?.granted),
      unavailable: false,
      canAskAgain: res?.canAskAgain !== false,
    };
  } catch {
    return { granted: false, unavailable: false, canAskAgain: false };
  }
}

/**
 * Start speech recognition tuned for Indian English or Hindi, emitting volumechange events.
 * @param {'en-IN' | 'hi-IN' | 'hinglish'} localeMode
 */
export function startVoiceRecognition(localeMode = 'en-IN') {
  const mod = getSpeechRecognitionModule();
  if (!mod) return false;

  const osLang = localeMode === 'hi-IN' ? 'hi-IN' : 'en-IN';
  try {
    mod.start({
      lang: osLang,
      interimResults: true,
      continuous: false,
      maxAlternatives: 1,
      volumeChangeEventOptions: {
        enabled: true,
        intervalMillis: 75,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export function stopVoiceRecognition() {
  const mod = getSpeechRecognitionModule();
  try {
    mod?.stop();
  } catch {
    // Ignore stop errors when already idle
  }
}

export function abortVoiceRecognition() {
  const mod = getSpeechRecognitionModule();
  try {
    mod?.abort();
  } catch {
    // Ignore abort errors
  }
}

export function speakNemoLine(
  text,
  { localeMode = 'en-IN', muted = false, onStart, onDone, onStopped, onError } = {}
) {
  if (muted || !text) {
    onDone?.();
    return;
  }
  const Speech = getSpeechModule();
  if (!Speech) {
    onDone?.();
    return;
  }

  try {
    Speech.stop();
    Speech.speak(text, {
      language: localeMode === 'hi-IN' ? 'hi-IN' : 'en-IN',
      pitch: 1.05,
      rate: 0.95,
      onStart,
      onDone,
      onStopped,
      onError: () => onError?.(),
    });
  } catch {
    onDone?.();
  }
}

export function stopNemoSpeech() {
  const Speech = getSpeechModule();
  try {
    Speech?.stop();
  } catch {
    // Ignore
  }
}
