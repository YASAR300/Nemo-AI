import { env } from '../../config/env.js';
import { isGroqConfigured } from '../llm/groqClient.js';

const TTS_CACHE = new Map();
const MAX_CACHE_ENTRIES = 32;

function getCacheKey({ text, locale, speaker }) {
  return `${speaker}|${locale}|${text.trim().toLowerCase()}`;
}

function saveToCache(key, value) {
  if (TTS_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = TTS_CACHE.keys().next().value;
    if (oldestKey) TTS_CACHE.delete(oldestKey);
  }
  TTS_CACHE.set(key, { ...value, cachedAt: Date.now() });
}

function resolveQwenLanguage(locale) {
  if (locale === 'hi-IN' || locale === 'hinglish') return 'Auto';
  return 'English';
}

function resolveDefaultInstruct(locale) {
  if (locale === 'hi-IN' || locale === 'hinglish') {
    return 'Speak warmly, clearly, and naturally like a helpful friend.';
  }
  return 'Speak warmly, clearly, and cheerfully with natural pacing.';
}

async function synthesizeWithQwen3Tts({ text, locale, speaker, styleInstruct }) {
  const baseUrl = String(env.QWEN_TTS_SPACE_URL || 'https://qwen-qwen3-tts.hf.space').replace(/\/$/, '');
  const chosenSpeaker = speaker || env.QWEN_TTS_SPEAKER || 'Serena';
  const language = resolveQwenLanguage(locale);
  const instruct = styleInstruct || resolveDefaultInstruct(locale);
  const modelSize = env.QWEN_TTS_MODEL_SIZE || '1.7B';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 22000);

  try {
    const initResp = await fetch(`${baseUrl}/gradio_api/call/generate_custom_voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [text, language, chosenSpeaker, instruct, modelSize],
      }),
      signal: controller.signal,
    });

    if (!initResp.ok) {
      throw new Error(`Qwen3-TTS queue failed (${initResp.status})`);
    }
    const initJson = await initResp.json();
    const eventId = initJson?.event_id;
    if (!eventId) {
      throw new Error('Qwen3-TTS missing event_id');
    }

    const sseResp = await fetch(
      `${baseUrl}/gradio_api/call/generate_custom_voice/${encodeURIComponent(eventId)}`,
      { signal: controller.signal }
    );
    if (!sseResp.ok) {
      throw new Error(`Qwen3-TTS stream failed (${sseResp.status})`);
    }

    const sseText = await sseResp.text();
    const lines = sseText.split(/\r?\n/);
    let lastDataLine = '';
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].startsWith('event: error')) {
        throw new Error('Qwen3-TTS returned stream error');
      }
      if (lines[i].startsWith('data: ')) {
        lastDataLine = lines[i].slice(6).trim();
      }
    }

    if (!lastDataLine) {
      throw new Error('Qwen3-TTS returned empty result');
    }

    const parsed = JSON.parse(lastDataLine);
    const fileObj = Array.isArray(parsed) ? parsed[0] : null;
    const audioUrl = fileObj?.url || (fileObj?.path ? `${baseUrl}/gradio_api/file=${fileObj.path}` : null);
    if (!audioUrl) {
      throw new Error('Qwen3-TTS response missing audio url');
    }

    return {
      provider: 'qwen3-tts',
      speaker: chosenSpeaker,
      mimeType: 'audio/wav',
      audioUrl,
      audioBase64: null,
      fallback: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function synthesizeWithGroqOrpheus({ text }) {
  if (!isGroqConfigured()) {
    throw new Error('GROQ_API_KEY not configured');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const resp = await fetch('https://api.groq.com/openai/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GROQ_API_KEY.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english',
        input: text,
        voice: 'autumn',
        response_format: 'wav',
      }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Groq TTS (${resp.status}): ${errText.slice(0, 180)}`);
    }

    const arrayBuf = await resp.arrayBuffer();
    const audioBase64 = Buffer.from(arrayBuf).toString('base64');

    return {
      provider: 'groq-orpheus',
      speaker: 'autumn',
      mimeType: 'audio/wav',
      audioUrl: null,
      audioBase64,
      fallback: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Synthesize Nemo's spoken line using Qwen3-TTS (primary), Groq Orpheus (fallback),
 * or instruct the mobile client to fall back cleanly to on-device speech.
 * @param {{ text: string, locale?: 'en-IN' | 'hi-IN' | 'hinglish', speaker?: string, styleInstruct?: string }} params
 */
export async function synthesizeNemoVoice({
  text,
  locale = 'en-IN',
  speaker = env.QWEN_TTS_SPEAKER || 'Serena',
  styleInstruct,
}) {
  const cleanText = String(text || '').trim().slice(0, 420);
  if (!cleanText) {
    return {
      provider: 'device',
      speaker: 'device',
      mimeType: null,
      audioUrl: null,
      audioBase64: null,
      fallback: 'device',
    };
  }

  const key = getCacheKey({ text: cleanText, locale, speaker });
  const cached = TTS_CACHE.get(key);
  if (cached && Date.now() - cached.cachedAt < 20 * 60 * 1000) {
    return {
      provider: cached.provider,
      speaker: cached.speaker,
      mimeType: cached.mimeType,
      audioUrl: cached.audioUrl,
      audioBase64: cached.audioBase64,
      fallback: null,
      cached: true,
    };
  }

  const preferGroq = env.TTS_PROVIDER === 'groq';
  const order =
    env.TTS_PROVIDER === 'device'
      ? []
      : preferGroq
        ? ['groq', 'qwen3']
        : ['qwen3', 'groq'];

  for (const engine of order) {
    try {
      const result =
        engine === 'qwen3'
          ? await synthesizeWithQwen3Tts({ text: cleanText, locale, speaker, styleInstruct })
          : await synthesizeWithGroqOrpheus({ text: cleanText });

      if (result?.audioUrl || result?.audioBase64) {
        saveToCache(key, result);
        return result;
      }
    } catch {
      // Try next TTS provider cleanly
    }
  }

  return {
    provider: 'device',
    speaker: 'device',
    mimeType: null,
    audioUrl: null,
    audioBase64: null,
    fallback: 'device',
  };
}
