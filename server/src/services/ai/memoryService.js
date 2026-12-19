import { z } from 'zod';
import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import { callFastUtilityLlm } from './llmAdapter.js';

const MAX_MEMORIES_PER_USER = 30;

const MemoryExtractionSchema = z.object({
  facts: z
    .array(
      z.object({
        category: z.enum(['goal', 'preference', 'habit', 'income', 'commitment', 'general']).default('general'),
        content: z.string().trim().min(5).max(200),
      })
    )
    .max(5)
    .default([]),
});

export async function listActiveMemories(userId, limit = 30) {
  const res = await query(
    `SELECT id, category, content, confidence, created_at, updated_at
     FROM user_memories
     WHERE user_id = $1 AND is_active = true
     ORDER BY updated_at DESC, created_at DESC
     LIMIT $2`,
    [userId, limit]
  );
  return res.rows.map((r) => ({
    id: r.id,
    category: r.category,
    content: r.content,
    confidence: Number(r.confidence),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function deleteMemory(userId, memoryId) {
  const res = await query(
    'DELETE FROM user_memories WHERE id = $1 AND user_id = $2 RETURNING id',
    [memoryId, userId]
  );
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Memory not found' });
  }
  return { deleted: true, id: memoryId };
}

/**
 * Extract durable user facts from recent messages into user_memories (max 30, deduped),
 * respecting profiles.ai_memory_opt_in.
 */
export async function extractDurableMemories({ userId, conversationId, recentMessages }) {
  const profRes = await query(
    'SELECT ai_memory_opt_in FROM profiles WHERE user_id = $1 LIMIT 1',
    [userId]
  );
  if (profRes.rows[0]?.ai_memory_opt_in === false) return [];

  if (!recentMessages || recentMessages.length < 2) return [];

  const transcript = recentMessages
    .slice(-8)
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n');

  const raw = await callFastUtilityLlm({
    systemPrompt: `Extract ONLY durable, useful personal finance preferences or future intentions explicitly shared by the user (e.g. "Saving for a laptop by March", "Prefers weekly check-ins", "Plans to cut dining spend").
Ignore transient greetings or numbers that belong in transactions.
Return ONLY JSON: { "facts": [{ "category": "goal"|"preference"|"habit"|"income"|"commitment"|"general", "content": "short sentence" }] }`,
    userPrompt: transcript,
    expectJson: true,
    maxTokens: 320,
  });

  const parsed = MemoryExtractionSchema.safeParse(raw || {});
  if (!parsed.success || parsed.data.facts.length === 0) return [];

  const existing = await query(
    'SELECT id, LOWER(content) AS lc FROM user_memories WHERE user_id = $1 AND is_active = true',
    [userId]
  );
  const existingSet = new Set(existing.rows.map((r) => r.lc));

  const added = [];
  for (const fact of parsed.data.facts) {
    const clean = fact.content.trim();
    const lc = clean.toLowerCase();
    if (existingSet.has(lc)) continue;

    // Enforce max 30 active memories by pruning oldest if needed
    if (existingSet.size >= MAX_MEMORIES_PER_USER) {
      await query(
        `DELETE FROM user_memories
         WHERE id = (
           SELECT id FROM user_memories
           WHERE user_id = $1 AND is_active = true
           ORDER BY updated_at ASC, created_at ASC
           LIMIT 1
         )`,
        [userId]
      );
    }

    const ins = await query(
      `INSERT INTO user_memories (user_id, category, content)
       VALUES ($1, $2, $3)
       RETURNING id, category, content`,
      [userId, fact.category, clean]
    );
    if (ins.rows[0]) {
      existingSet.add(lc);
      added.push(ins.rows[0]);
    }
  }

  await query('UPDATE conversations SET memory_extracted_at = now() WHERE id = $1', [conversationId]);
  return added;
}
