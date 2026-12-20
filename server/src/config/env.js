import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('*'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .default('postgresql://nemo:nemo_dev_password@localhost:5432/nemo'),
  JWT_SECRET: z.string().min(8).default('dev-jwt-secret-change-in-production'),
  JWT_REFRESH_SECRET: z.string().min(8).default('dev-jwt-refresh-secret-change-in-production'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),
  ANTHROPIC_API_KEY: z.string().optional().default(''),
  LLM_MODEL_CHAT: z.string().default('claude-sonnet-4-20250514'),
  LLM_MODEL_FAST: z.string().default('claude-haiku-4-5-20251001'),
  GROQ_API_KEY: z.string().optional().default(''),
  GROQ_MODEL_CHAT: z.string().default('qwen/qwen3.8-27b'),
  GROQ_MODEL_FAST: z.string().default('qwen/qwen3.8-27b'),
  GROQ_TTS_MODEL: z.string().default('canopylabs/orpheus-v1-english'),
  GROQ_STT_MODEL: z.string().default('whisper-large-v3-turbo'),
  TTS_PROVIDER: z.enum(['qwen3', 'groq', 'device']).default('qwen3'),
  QWEN_TTS_SPACE_URL: z.string().default('https://qwen-qwen3-tts.hf.space'),
  QWEN_TTS_SPEAKER: z.string().default('Serena'),
  QWEN_TTS_MODEL_SIZE: z.enum(['0.6B', '1.7B']).default('1.7B'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_CALLBACK_URL: z.string().optional().default(''),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.flatten().fieldErrors;
  throw new Error(`Invalid environment configuration: ${JSON.stringify(formatted)}`);
}

if (parsed.data.NODE_ENV === 'production') {
  const weakSecrets = new Set([
    'dev-jwt-secret-change-in-production',
    'dev-jwt-refresh-secret-change-in-production',
  ]);
  if (weakSecrets.has(parsed.data.JWT_SECRET) || weakSecrets.has(parsed.data.JWT_REFRESH_SECRET)) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be set to strong unique values in production.');
  }
}

export const env = parsed.data;
