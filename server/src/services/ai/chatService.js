import { query } from '../../db/pool.js';
import { AppError } from '../../utils/errors.js';
import { getFinancialProfile } from '../profileService.js';
import { callFastUtilityLlm, streamAssistantTurn } from './llmAdapter.js';
import { extractDurableMemories, listActiveMemories } from './memoryService.js';
import { buildNemoSystemPrompt, parseAssistantMetadata } from './nemoPrompt.js';

function formatConversation(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title || 'New chat',
    summary: row.summary || null,
    lastMessagePreview: row.last_message_preview || '',
    lastExpression: row.last_expression || 'happy',
    messageCount: Number(row.message_count || 0),
    lastMessageAt: row.last_message_at || row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatMessage(row) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: row.content,
    blocks: Array.isArray(row.blocks) ? row.blocks : [],
    suggestions: Array.isArray(row.suggestions) ? row.suggestions : [],
    expression: row.expression || null,
    createdAt: row.created_at,
  };
}

export async function createConversation(userId, { title } = {}) {
  const res = await query(
    `INSERT INTO conversations (user_id, title, last_message_at)
     VALUES ($1, $2, now())
     RETURNING *, ''::text AS last_message_preview, 'happy'::text AS last_expression, 0::int AS message_count`,
    [userId, title || null]
  );
  return formatConversation(res.rows[0]);
}

export async function listConversations(userId, { search } = {}) {
  const params = [userId];
  let searchSql = '';
  if (search) {
    params.push(`%${search}%`);
    searchSql = `AND (COALESCE(c.title, '') ILIKE $2 OR EXISTS (SELECT 1 FROM messages m2 WHERE m2.conversation_id = c.id AND m2.content ILIKE $2))`;
  }

  const res = await query(
    `SELECT c.*,
            COALESCE((
              SELECT m.content FROM messages m
              WHERE m.conversation_id = c.id
              ORDER BY m.created_at DESC
              LIMIT 1
            ), '') AS last_message_preview,
            COALESCE((
              SELECT m.expression FROM messages m
              WHERE m.conversation_id = c.id AND m.role = 'assistant'
              ORDER BY m.created_at DESC
              LIMIT 1
            ), 'happy') AS last_expression,
            (SELECT COUNT(*)::int FROM messages m WHERE m.conversation_id = c.id) AS message_count
     FROM conversations c
     WHERE c.user_id = $1 ${searchSql}
     ORDER BY COALESCE(c.last_message_at, c.created_at) DESC
     LIMIT 60`,
    params
  );
  return { items: res.rows.map(formatConversation) };
}

export async function getConversationMessages(userId, conversationId) {
  const convRes = await query(
    'SELECT * FROM conversations WHERE id = $1 AND user_id = $2 LIMIT 1',
    [conversationId, userId]
  );
  if (!convRes.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Conversation not found' });
  }

  const msgRes = await query(
    `SELECT * FROM messages
     WHERE conversation_id = $1 AND user_id = $2
     ORDER BY created_at ASC`,
    [conversationId, userId]
  );

  return {
    conversation: formatConversation(convRes.rows[0]),
    messages: msgRes.rows.map(formatMessage),
  };
}

export async function renameConversation(userId, conversationId, title) {
  const res = await query(
    `UPDATE conversations
     SET title = $1, updated_at = now()
     WHERE id = $2 AND user_id = $3
     RETURNING *`,
    [title.trim(), conversationId, userId]
  );
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Conversation not found' });
  }
  return { conversation: formatConversation(res.rows[0]) };
}

export async function deleteConversation(userId, conversationId) {
  const res = await query(
    'DELETE FROM conversations WHERE id = $1 AND user_id = $2 RETURNING id',
    [conversationId, userId]
  );
  if (!res.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Conversation not found' });
  }
  return { deleted: true, id: conversationId };
}

export async function clearAllConversations(userId) {
  const res = await query('DELETE FROM conversations WHERE user_id = $1 RETURNING id', [userId]);
  return { deletedCount: res.rowCount || 0 };
}

async function generateConversationTitle(userMessage, assistantReply) {
  try {
    const title = await callFastUtilityLlm({
      systemPrompt:
        'Generate a short 3 to 5 word title summarizing this personal finance chat. Return ONLY the title with no quotes or punctuation.',
      userPrompt: `User: ${userMessage}\nAssistant: ${assistantReply.slice(0, 240)}`,
      expectJson: false,
      maxTokens: 24,
    });
    const clean = String(title || '').replace(/["'*#]/g, '').trim().slice(0, 60);
    return clean || null;
  } catch {
    return null;
  }
}

async function updateRollingSummaryIfNeeded(conversation, allMessages) {
  const total = allMessages.length;
  const alreadySummarized = Number(conversation.summarized_message_count || 0);
  if (total <= 20 || total - alreadySummarized < 10) return;

  const sliceToSummarize = allMessages.slice(alreadySummarized, total - 12);
  if (sliceToSummarize.length === 0) return;

  try {
    const textBlock = sliceToSummarize
      .map((m) => `${m.role.toUpperCase()}: ${m.content.slice(0, 280)}`)
      .join('\n');
    const summary = await callFastUtilityLlm({
      systemPrompt:
        'Compress this conversation snippet into 3-4 concise bullet points preserving key numbers discussed and decisions made.',
      userPrompt: `${conversation.summary ? `Prior summary:\n${conversation.summary}\n\nNew lines:\n` : ''}${textBlock}`,
      expectJson: false,
      maxTokens: 240,
    });
    if (summary) {
      await query(
        'UPDATE conversations SET summary = $1, summarized_message_count = $2 WHERE id = $3',
        [summary, total - 12, conversation.id]
      );
    }
  } catch {
    // Non-critical background summary
  }
}

/**
 * Persist user message, run LLM + SQL tools with live SSE callbacks, persist assistant reply,
 * and fire background title / summary / durable memory updates.
 */
export async function streamChatMessageTurn({ userId, conversationId, content, contextNote, sendEvent }) {
  const [convRes, userRes, fp, memories] = await Promise.all([
    query('SELECT * FROM conversations WHERE id = $1 AND user_id = $2 LIMIT 1', [
      conversationId,
      userId,
    ]),
    query('SELECT id, full_name FROM users WHERE id = $1 LIMIT 1', [userId]),
    getFinancialProfile(userId),
    listActiveMemories(userId, 12),
  ]);

  const conversation = convRes.rows[0];
  if (!conversation) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'Conversation not found' });
  }

  // Persist user message immediately
  const userMsgRes = await query(
    `INSERT INTO messages (conversation_id, user_id, role, content)
     VALUES ($1, $2, 'user', $3)
     RETURNING *`,
    [conversationId, userId, content.trim()]
  );
  const savedUserMsg = formatMessage(userMsgRes.rows[0]);
  sendEvent('user_message', { message: savedUserMsg });

  const historyRes = await query(
    `SELECT * FROM messages
     WHERE conversation_id = $1 AND user_id = $2
     ORDER BY created_at ASC`,
    [conversationId, userId]
  );
  const allMsgs = historyRes.rows;
  const recentWindow = allMsgs.slice(-20).map((m) => ({
    role: m.role === 'system' ? 'assistant' : m.role,
    content: m.content,
  }));

  if (contextNote && recentWindow.length > 0) {
    const lastIdx = recentWindow.length - 1;
    recentWindow[lastIdx] = {
      ...recentWindow[lastIdx],
      content: `[Screen context: ${contextNote}]\n${recentWindow[lastIdx].content}`,
    };
  }

  const systemPrompt = buildNemoSystemPrompt({
    user: { fullName: userRes.rows[0]?.full_name },
    fp,
    memories,
    summary: conversation.summary,
  });

  let rawResponseText = '';
  let richBlocks = [];
  let visibleBuffer = '';
  let emittedLength = 0;

  try {
    const res = await streamAssistantTurn({
      systemPrompt,
      messages: recentWindow,
      userId,
      onToolStart: (info) => sendEvent('tool_start', info),
      onToolResult: (info) => sendEvent('tool_result', info),
      onToken: (delta) => {
        visibleBuffer += delta;
        // Stop streaming visible tokens as soon as trailing [EXPRESSION: or [SUGGESTIONS: tag starts
        const markerIdx = visibleBuffer.search(/\[(?:EXPRESSION|SUGGESTIONS):/i);
        const safeEnd = markerIdx >= 0 ? markerIdx : Math.max(0, visibleBuffer.length - 14);
        if (safeEnd > emittedLength) {
          const slice = visibleBuffer.slice(emittedLength, safeEnd);
          emittedLength = safeEnd;
          sendEvent('token', { delta: slice });
        }
      },
    });
    rawResponseText = res.rawText;
    richBlocks = res.blocks || [];
  } catch (err) {
    console.error('[ChatAI] streamAssistantTurn failed:', err?.message || err);
    rawResponseText =
      "I hit a quick snag reaching my AI engine right now, so I couldn't finish analyzing that. Your saved numbers are safe — tap Retry in a moment and I'll jump right back in.\n[EXPRESSION: worried]\n[SUGGESTIONS: \"How much do I have left this month?\" | \"Where am I spending most?\"]";
  }

  const parsed = parseAssistantMetadata(rawResponseText);

  // Flush any remaining clean characters before metadata tags
  if (parsed.content.length > emittedLength) {
    sendEvent('token', { delta: parsed.content.slice(emittedLength) });
  }

  if (richBlocks.length > 0) {
    sendEvent('blocks', { blocks: richBlocks });
  }

  const assistantMsgRes = await query(
    `INSERT INTO messages (conversation_id, user_id, role, content, blocks, suggestions, expression)
     VALUES ($1, $2, 'assistant', $3, $4::jsonb, $5::jsonb, $6)
     RETURNING *`,
    [
      conversationId,
      userId,
      parsed.content,
      JSON.stringify(richBlocks),
      JSON.stringify(parsed.suggestions),
      parsed.expression,
    ]
  );
  const savedAssistantMsg = formatMessage(assistantMsgRes.rows[0]);

  let nextTitle = conversation.title;
  if (!nextTitle && allMsgs.length <= 2) {
    const generated = await generateConversationTitle(content, parsed.content);
    if (generated) nextTitle = generated;
  }

  await query(
    `UPDATE conversations
     SET title = COALESCE($1, title),
         last_message_at = now(),
         updated_at = now()
     WHERE id = $2 AND user_id = $3`,
    [nextTitle, conversationId, userId]
  );

  // Background rolling summary & long-term memory extraction
  const fullForBg = [...allMsgs, assistantMsgRes.rows[0]];
  updateRollingSummaryIfNeeded(conversation, fullForBg).catch(() => {});
  extractDurableMemories({
    userId,
    conversationId,
    recentMessages: fullForBg,
  }).catch(() => {});

  sendEvent('done', {
    message: savedAssistantMsg,
    conversationTitle: nextTitle || 'New chat',
  });
}
