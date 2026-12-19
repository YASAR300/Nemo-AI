import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';
import { callGroqChatJson, isGroqConfigured } from '../llm/groqClient.js';
import { parseStatementAmount, parseStatementDate } from './parsers.js';

const LlmTxItemSchema = z.object({
  date: z.string().min(4),
  description: z.string().min(1).max(400),
  amount: z.union([z.number(), z.string()]),
  direction: z.enum(['debit', 'credit']),
  runningBalance: z.union([z.number(), z.string(), z.null()]).optional().default(null),
});

const LlmExtractionSchema = z.object({
  bankName: z.string().nullable().optional().default(null),
  accountLast4: z.string().max(8).nullable().optional().default(null),
  periodStart: z.string().nullable().optional().default(null),
  periodEnd: z.string().nullable().optional().default(null),
  openingBalance: z.union([z.number(), z.string(), z.null()]).optional().default(null),
  closingBalance: z.union([z.number(), z.string(), z.null()]).optional().default(null),
  transactions: z.array(LlmTxItemSchema).default([]),
});

const LlmBatchCategorySchema = z.object({
  items: z.array(
    z.object({
      index: z.coerce.number().int().min(0),
      categorySlug: z.string().min(1),
      merchant: z.string().min(1).max(80).optional(),
      confidence: z.coerce.number().min(0).max(1).default(0.75),
    })
  ),
});

function isAnthropicConfigured() {
  const key = String(env.ANTHROPIC_API_KEY || '').trim();
  return Boolean(key && !key.startsWith('your_') && key.startsWith('sk-'));
}

export function isLlmConfigured() {
  return isAnthropicConfigured() || isGroqConfigured();
}

function getAnthropicClient() {
  if (!isAnthropicConfigured()) {
    throw new AppError({
      statusCode: 503,
      code: 'AI_UNAVAILABLE',
      message: 'Nemo AI extraction is temporarily unavailable.',
    });
  }
  return new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
}

function extractJsonText(rawText) {
  const trimmed = String(rawText || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

async function callFastModelForJson({ contentBlocks, schema, systemPrompt }) {
  const hasDocumentBlock = Array.isArray(contentBlocks) && contentBlocks.some((b) => b?.type === 'document');
  const textPrompt = Array.isArray(contentBlocks)
    ? contentBlocks
        .filter((b) => b?.type === 'text')
        .map((b) => b.text)
        .join('\n')
    : String(contentBlocks || '');

  // If text-only and Groq is configured (and Anthropic missing or used as fast fallback)
  if (!hasDocumentBlock && isGroqConfigured() && !isAnthropicConfigured()) {
    let groqMessages = [{ role: 'user', content: textPrompt }];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const parsedJson = await callGroqChatJson({
          systemPrompt,
          messages: groqMessages,
          model: env.GROQ_MODEL_FAST || 'qwen/qwen3.8-27b',
          temperature: 0,
          maxTokens: 3200,
        });
        return schema.parse(parsedJson);
      } catch (err) {
        const isParseOrSchema = err instanceof SyntaxError || err instanceof z.ZodError;
        if (!isParseOrSchema || attempt === 1) {
          throw new AppError({
            statusCode: 503,
            code: 'AI_UNAVAILABLE',
            message: 'Nemo AI extraction service is temporarily unavailable. Please retry in a moment.',
          });
        }
        groqMessages = [
          ...groqMessages,
          { role: 'user', content: 'Return ONLY a single valid JSON object matching the schema.' },
        ];
      }
    }
  }

  const client = getAnthropicClient();
  const model = env.LLM_MODEL_FAST || 'claude-haiku-4-5-20251001';

  let lastError = null;
  let messages = [{ role: 'user', content: contentBlocks }];

  // Try once, and retry once if JSON or Zod validation fails
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await client.messages.create({
        model,
        max_tokens: 4096,
        temperature: 0,
        system: systemPrompt,
        messages,
      });

      const textPart = response.content?.find((b) => b.type === 'text')?.text || '';
      const jsonStr = extractJsonText(textPart);
      const parsedJson = JSON.parse(jsonStr);
      return schema.parse(parsedJson);
    } catch (err) {
      lastError = err;
      const isParseOrSchema =
        err instanceof SyntaxError || err instanceof z.ZodError;

      if (!isParseOrSchema || attempt === 1) {
        if (!isParseOrSchema) {
          throw new AppError({
            statusCode: 503,
            code: 'AI_UNAVAILABLE',
            message: 'Nemo AI extraction service is temporarily unavailable. Please retry in a moment.',
          });
        }
        throw err;
      }

      messages = [
        ...messages,
        {
          role: 'user',
          content:
            'Your previous response was not valid JSON matching the requested schema. Return ONLY a single valid JSON object with no markdown or commentary.',
        },
      ];
    }
  }

  throw lastError;
}

function normalizeLlmExtractionResult(parsed) {
  const txs = [];
  for (const item of parsed.transactions || []) {
    const occurredOn = parseStatementDate(item.date);
    const amt = parseStatementAmount(item.amount);
    if (!occurredOn || !amt) continue;
    const bal = item.runningBalance !== null ? parseStatementAmount(item.runningBalance)?.amount ?? null : null;
    txs.push({
      occurredOn,
      description: String(item.description).trim(),
      amount: amt.amount,
      direction: item.direction,
      runningBalance: bal,
      rawLine: `${item.date} ${item.description} ${item.amount} ${item.direction}`.slice(0, 320),
    });
  }

  return {
    meta: {
      bankName: parsed.bankName || null,
      accountLast4: parsed.accountLast4 ? String(parsed.accountLast4).slice(-4) : null,
      periodStart: parsed.periodStart ? parseStatementDate(parsed.periodStart) : null,
      periodEnd: parsed.periodEnd ? parseStatementDate(parsed.periodEnd) : null,
      openingBalance:
        parsed.openingBalance !== null
          ? parseStatementAmount(parsed.openingBalance)?.amount ?? null
          : null,
      closingBalance:
        parsed.closingBalance !== null
          ? parseStatementAmount(parsed.closingBalance)?.amount ?? null
          : null,
    },
    transactions: txs,
  };
}

const EXTRACTION_SYSTEM_PROMPT = `You are a precision bank statement transaction extractor.
Extract every genuine transaction from the statement and return ONLY strict JSON matching:
{
  "bankName": string | null,
  "accountLast4": string | null,
  "periodStart": "YYYY-MM-DD" | null,
  "periodEnd": "YYYY-MM-DD" | null,
  "openingBalance": number | null,
  "closingBalance": number | null,
  "transactions": [
    {
      "date": "YYYY-MM-DD",
      "description": "cleaned narration",
      "amount": positive number,
      "direction": "debit" | "credit",
      "runningBalance": number | null
    }
  ]
}
Rules:
- Support Indian formats: DD/MM/YYYY, DD-MMM-YY, Dr/Cr suffixes, separate Debit/Credit columns, lakh commas (1,25,450.00), UPI/NEFT/IMPS/ATM narrations.
- Exclude opening balance, closing balance, brought/carried forward, page headers/footers, and total summary rows from transactions.
- Never invent transactions.`;

/**
 * Extract transactions directly from a scanned PDF via Anthropic document input.
 * @param {Buffer} pdfBuffer
 */
export async function extractFromScannedPdfWithLlm(pdfBuffer) {
  const base64Pdf = pdfBuffer.toString('base64');
  const parsed = await callFastModelForJson({
    systemPrompt: EXTRACTION_SYSTEM_PROMPT,
    schema: LlmExtractionSchema,
    contentBlocks: [
      {
        type: 'document',
        source: {
          type: 'base64',
          media_type: 'application/pdf',
          data: base64Pdf,
        },
      },
      {
        type: 'text',
        text: 'Extract the bank statement metadata and all transactions from this PDF.',
      },
    ],
  });

  return normalizeLlmExtractionResult(parsed);
}

/**
 * Chunk page texts into groups and extract transactions using LLM_MODEL_FAST.
 * @param {string[]} pageTexts
 */
export async function extractFromPageChunksWithLlm(pageTexts) {
  const PAGES_PER_CHUNK = 3;
  const combinedMeta = {
    bankName: null,
    accountLast4: null,
    periodStart: null,
    periodEnd: null,
    openingBalance: null,
    closingBalance: null,
  };
  const allTransactions = [];

  for (let i = 0; i < pageTexts.length; i += PAGES_PER_CHUNK) {
    const chunkText = pageTexts
      .slice(i, i + PAGES_PER_CHUNK)
      .map((t, idx) => `--- Page ${i + idx + 1} ---\n${t}`)
      .join('\n\n');

    if (!chunkText.trim()) continue;

    const parsed = await callFastModelForJson({
      systemPrompt: EXTRACTION_SYSTEM_PROMPT,
      schema: LlmExtractionSchema,
      contentBlocks: [
        {
          type: 'text',
          text: `Extract metadata and transactions from these statement pages:\n\n${chunkText}`,
        },
      ],
    });

    const normalized = normalizeLlmExtractionResult(parsed);
    combinedMeta.bankName = combinedMeta.bankName || normalized.meta.bankName;
    combinedMeta.accountLast4 = combinedMeta.accountLast4 || normalized.meta.accountLast4;
    combinedMeta.periodStart = combinedMeta.periodStart || normalized.meta.periodStart;
    combinedMeta.periodEnd = normalized.meta.periodEnd || combinedMeta.periodEnd;
    if (combinedMeta.openingBalance === null && normalized.meta.openingBalance !== null) {
      combinedMeta.openingBalance = normalized.meta.openingBalance;
    }
    if (normalized.meta.closingBalance !== null) {
      combinedMeta.closingBalance = normalized.meta.closingBalance;
    }
    allTransactions.push(...normalized.transactions);
  }

  return {
    meta: combinedMeta,
    transactions: allTransactions,
  };
}

/**
 * Batch categorise uncertain transactions using LLM_MODEL_FAST.
 * @param {Array<{ index: number, description: string, merchant: string, direction: string, amount: number }>} rows
 * @param {Array<{ slug: string, name: string, type: string }>} categories
 */
export async function batchCategoriseWithLlm(rows, categories) {
  if (!rows.length || !isLlmConfigured()) return [];

  const catList = categories.map((c) => `${c.slug} (${c.type}): ${c.name}`).join('\n');
  const payloadRows = rows.map((r) => ({
    index: r.index,
    description: r.description,
    merchant: r.merchant,
    direction: r.direction,
    amount: r.amount,
  }));

  const parsed = await callFastModelForJson({
    systemPrompt: `Categorise bank transactions strictly into the provided category slugs.
Return ONLY JSON: { "items": [{ "index": number, "categorySlug": string, "merchant": string, "confidence": number }] }`,
    schema: LlmBatchCategorySchema,
    contentBlocks: [
      {
        type: 'text',
        text: `Categories:\n${catList}\n\nTransactions:\n${JSON.stringify(payloadRows)}`,
      },
    ],
  });

  return parsed.items;
}
