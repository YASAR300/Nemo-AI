import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { onboardingApi } from '@/api/onboardingApi';
import { usePreferencesStore } from '@/store/usePreferencesStore';

let activePlayer = null;
let activePlayerSub = null;
let speechToken = 0;

export function isSpeechRecognitionAvailable() {
  if (Platform.OS === 'web') return false;
  return Boolean(requireOptionalNativeModule('ExpoSpeechRecognition'));
}

export function isTextToSpeechAvailable() {
  if (Platform.OS === 'web') return true;
  return Boolean(requireOptionalNativeModule('ExpoSpeech'));
}

export function isCloudAudioPlaybackAvailable() {
  if (Platform.OS === 'web') return true;
  return Boolean(requireOptionalNativeModule('ExpoAudio'));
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

function getExpoAudioModule() {
  if (Platform.OS === 'web' || !isCloudAudioPlaybackAvailable()) return null;
  try {
    return require('expo-audio');
  } catch {
    return null;
  }
}

function cleanupActiveAudioPlayer() {
  try {
    activePlayerSub?.remove?.();
  } catch {
    // ignore
  }
  activePlayerSub = null;
  try {
    activePlayer?.pause?.();
    activePlayer?.remove?.();
  } catch {
    // ignore
  }
  activePlayer = null;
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

function speakWithDeviceTts(text, { localeMode, onStart, onDone, onStopped, onError }) {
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

async function resolvePlayableUri(ttsResult) {
  if (ttsResult?.audioUrl) return ttsResult.audioUrl;
  if (!ttsResult?.audioBase64) return null;
  if (Platform.OS === 'web') {
    return `data:${ttsResult.mimeType || 'audio/wav'};base64,${ttsResult.audioBase64}`;
  }
  try {
    const BlobUtil = require('react-native-blob-util').default;
    const outPath = `${BlobUtil.fs.dirs.CacheDir}/nemo_tts_${Date.now()}.wav`;
    await BlobUtil.fs.writeFile(outPath, ttsResult.audioBase64, 'base64');
    return outPath.startsWith('file://') ? outPath : `file://${outPath}`;
  } catch {
    return null;
  }
}

/**
 * Speak a Nemo line using Qwen3-TTS / Groq cloud synthesis (when native audio is available),
 * falling back seamlessly to on-device expo-speech with cancellation/barge-in support.
 */
export async function speakNemoLine(
  text,
  { localeMode = 'en-IN', muted = false, onStart, onDone, onStopped, onError } = {}
) {
  const myToken = ++speechToken;
  cleanupActiveAudioPlayer();

  if (muted || !text || !usePreferencesStore.getState().nemoVoiceEnabled) {
    onDone?.();
    return;
  }

  const expoAudio = getExpoAudioModule();
  if (expoAudio) {
    try {
      await expoAudio.setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
      const ttsRes = await onboardingApi.synthesizeVoice({
        text,
        locale: localeMode,
      });

      if (myToken !== speechToken) {
        onStopped?.();
        return;
      }

      const uri = await resolvePlayableUri(ttsRes);
      if (myToken !== speechToken) {
        onStopped?.();
        return;
      }

      if (uri) {
        const player = expoAudio.createAudioPlayer(uri);
        activePlayer = player;
        let started = false;

        activePlayerSub = player.addListener('playbackStatusUpdate', (status) => {
          if (myToken !== speechToken) {
            cleanupActiveAudioPlayer();
            return;
          }
          if (!started && status?.playing) {
            started = true;
            onStart?.();
          }
          if (status?.didJustFinish) {
            cleanupActiveAudioPlayer();
            onDone?.();
          }
        });

        onStart?.();
        started = true;
        player.play();
        return;
      }
    } catch {
      if (myToken !== speechToken) {
        onStopped?.();
        return;
      }
      // Fall back transparently to on-device TTS
    }
  }

  if (myToken !== speechToken) {
    onStopped?.();
    return;
  }

  speakWithDeviceTts(text, { localeMode, onStart, onDone, onStopped, onError });
}

export function stopNemoSpeech() {
  speechToken += 1;
  cleanupActiveAudioPlayer();
  const Speech = getSpeechModule();
  try {
    Speech?.stop();
  } catch {
    // Ignore
  }
}
