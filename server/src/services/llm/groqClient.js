import { env } from '../../config/env.js';

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

export function isGroqConfigured() {
  const key = String(env.GROQ_API_KEY || '').trim();
  return Boolean(key && key.startsWith('gsk_') && !key.includes('replace'));
}

export function extractJsonFromLlmText(rawText) {
  const noThink = String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
  const fenced = noThink.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = noThink.indexOf('{');
  const lastBrace = noThink.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return noThink.slice(firstBrace, lastBrace + 1);
  }
  return noThink;
}

/**
 * Call Groq OpenAI-compatible Chat Completions expecting strict JSON output.
 * @param {{ systemPrompt: string, messages: Array<{ role: string, content: string }>, model?: string, temperature?: number, maxTokens?: number }} params
 */
export async function callGroqChatJson({
  systemPrompt,
  messages,
  model = env.GROQ_MODEL_FAST || 'qwen/qwen3.8-27b',
  temperature = 0.2,
  maxTokens = 1200,
}) {
  if (!isGroqConfigured()) {
    throw new Error('GROQ_API_KEY is not configured');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const resp = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GROQ_API_KEY.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
      }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      throw new Error(`Groq chat failed (${resp.status}): ${errBody.slice(0, 200)}`);
    }

    const json = await resp.json();
    const content = json?.choices?.[0]?.message?.content || '';
    const jsonText = extractJsonFromLlmText(content);
    return JSON.parse(jsonText);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Transcribe spoken audio via Groq Whisper (whisper-large-v3-turbo).
 * @param {{ buffer: Buffer, fileName?: string, mimeType?: string, language?: string }} params
 */
export async function transcribeAudioWithGroq({
  buffer,
  fileName = 'voice.m4a',
  mimeType = 'audio/mp4',
  language = 'en',
}) {
  if (!isGroqConfigured()) {
    throw new Error('GROQ_API_KEY is not configured');
  }

  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), fileName);
  form.append('model', env.GROQ_STT_MODEL || 'whisper-large-v3-turbo');
  if (language) form.append('language', language);
  form.append('response_format', 'json');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const resp = await fetch(`${GROQ_BASE_URL}/audio/transcriptions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GROQ_API_KEY.trim()}`,
      },
      body: form,
      signal: controller.signal,
    });

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      throw new Error(`Groq STT failed (${resp.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await resp.json();
    return { text: String(data?.text || '').trim(), model: env.GROQ_STT_MODEL };
  } finally {
    clearTimeout(timeout);
  }
}
