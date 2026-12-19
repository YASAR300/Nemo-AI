import Anthropic from '@anthropic-ai/sdk';
import { env } from '../../config/env.js';
import { callGroqChatJson, extractJsonFromLlmText, isGroqConfigured } from '../llm/groqClient.js';
import { FINANCIAL_TOOLS_DEFINITIONS, TOOL_STATUS_LABELS, executeFinancialTool } from './financialTools.js';

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';

function isAnthropicConfigured() {
  const key = String(env.ANTHROPIC_API_KEY || '').trim();
  return Boolean(key && !key.startsWith('your_') && key.startsWith('sk-'));
}

export function getActiveAiProvider() {
  if (isGroqConfigured()) return 'groq';
  if (isAnthropicConfigured()) return 'anthropic';
  return 'none';
}

function toOpenAiTools(defs) {
  return defs.map((d) => ({
    type: 'function',
    function: {
      name: d.name,
      description: d.description,
      parameters: d.parameters,
    },
  }));
}

function toAnthropicTools(defs) {
  return defs.map((d) => ({
    name: d.name,
    description: d.description,
    input_schema: d.parameters,
  }));
}

/**
 * Strip <think>...</think> reasoning blocks if present before emitting visible tokens.
 */
function stripThinkBlocks(str) {
  return String(str || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
}

const QUANTITATIVE_INTENT_RE =
  /\b(left|spend|spending|spent|most|save|saving|savings|afford|subscription|subscriptions|reduce|commitment|commitments|earn|budget|goal|goals|income|expense|expenses|grocer|dining|compare|forecast|paycheck|much|balance|emi|debt|rent)\b/i;

function getGroqModelOrder() {
  const preferred = env.GROQ_MODEL_CHAT || 'qwen/qwen3.8-27b';
  return Array.from(
    new Set([
      preferred,
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
    ])
  );
}

async function fetchGroqWithModelFallback({ bodyBuilder, stream = false, signal }) {
  const models = getGroqModelOrder();
  let lastErr = null;

  for (const model of models) {
    const resp = await fetch(GROQ_CHAT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GROQ_API_KEY.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyBuilder(model)),
      signal,
    });

    if (resp.ok) {
      return { resp, model };
    }

    const errTxt = await resp.text().catch(() => '');
    lastErr = new Error(`Groq ${model} ${resp.status}: ${errTxt.slice(0, 220)}`);
    console.warn('[Groq Fallback]', lastErr.message);

    // Retry next model on rate-limit, transient server error, or tool-calling 400 quirks
    if (resp.status === 429 || resp.status >= 500 || (resp.status === 400 && !stream)) {
      continue;
    }
    throw lastErr;
  }

  throw lastErr || new Error('All Groq models failed');
}

async function runGroqWithToolsAndStream({
  systemPrompt,
  messages,
  userId,
  onToolStart,
  onToolResult,
  onToken,
  signal,
}) {
  const tools = toOpenAiTools(FINANCIAL_TOOLS_DEFINITIONS);
  const collectedBlocks = [];
  const trimmedHistory = messages.slice(-12).map((m, idx, arr) => {
    if (m.role === 'assistant' && idx < arr.length - 3 && String(m.content || '').length > 350) {
      return { role: m.role, content: `${String(m.content).slice(0, 340)}…` };
    }
    return { role: m.role, content: m.content };
  });
  const workingMessages = [{ role: 'system', content: systemPrompt }, ...trimmedHistory];

  const lastUserText =
    [...trimmedHistory].reverse().find((m) => m.role === 'user')?.content || '';
  let calledAnyTool = false;
  let forcedToolRetry = false;
  let nextToolChoice = 'auto';

  // Tool loop (non-streamed fast rounds up to 5 hops so tool args arrive intact)
  for (let round = 0; round < 5; round += 1) {
    const { resp } = await fetchGroqWithModelFallback({
      signal,
      bodyBuilder: (model) => ({
        model,
        messages: workingMessages,
        tools,
        tool_choice: nextToolChoice,
        temperature: 0.2,
        max_tokens: 1000,
      }),
    });
    nextToolChoice = 'auto';

    const json = await resp.json();
    const choice = json?.choices?.[0];
    const msg = choice?.message;
    if (!msg) throw new Error('Groq returned empty choice');

    const toolCalls = msg.tool_calls;
    if (Array.isArray(toolCalls) && toolCalls.length > 0) {
      calledAnyTool = true;
      workingMessages.push({
        role: 'assistant',
        content: msg.content || null,
        tool_calls: toolCalls,
      });

      for (const tc of toolCalls) {
        const fnName = tc?.function?.name;
        let fnArgs = {};
        try {
          fnArgs = tc?.function?.arguments ? JSON.parse(tc.function.arguments) : {};
        } catch {
          fnArgs = {};
        }

        const label = TOOL_STATUS_LABELS[fnName] || `Checking ${fnName}...`;
        onToolStart?.({ name: fnName, label });

        const { data, block } = await executeFinancialTool(userId, fnName, fnArgs);
        if (block) collectedBlocks.push(block);

        onToolResult?.({ name: fnName, label, hasBlock: Boolean(block) });

        workingMessages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(data).slice(0, 5500),
        });
      }
      continue;
    }

    const cleanFinal = stripThinkBlocks(msg.content || '').trim();
    const mentionsNumbers = /(₹|\$|Rs\.?|\d[\d,]*)/.test(cleanFinal);
    if (
      !calledAnyTool &&
      !forcedToolRetry &&
      (QUANTITATIVE_INTENT_RE.test(lastUserText) || mentionsNumbers)
    ) {
      forcedToolRetry = true;
      nextToolChoice = 'required';
      continue;
    }

    // No further tool calls -> emit clean final text smoothly without a redundant second API call
    if (cleanFinal) {
      const words = cleanFinal.split(/(\s+)/);
      for (let i = 0; i < words.length; i += 3) {
        const piece = words.slice(i, i + 3).join('');
        onToken?.(piece);
      }
      return { rawText: cleanFinal, blocks: collectedBlocks, provider: 'groq' };
    }
    break;
  }

  // Final streaming pass after tool loop exhausts
  const { resp: streamResp } = await fetchGroqWithModelFallback({
    stream: true,
    signal,
    bodyBuilder: (model) => ({
      model,
      messages: workingMessages,
      temperature: 0.25,
      max_tokens: 1000,
      stream: true,
    }),
  });

  if (!streamResp.body) {
    throw new Error('Groq stream missing response body');
  }

  const reader = streamResp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let insideThink = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const chunk = JSON.parse(payload);
        const delta = chunk?.choices?.[0]?.delta?.content;
        if (!delta) continue;

        let cleanDelta = delta;
        if (cleanDelta.includes('<think>')) {
          insideThink = true;
          cleanDelta = cleanDelta.split('<think>')[0];
        }
        if (insideThink) {
          if (cleanDelta.includes('</think>')) {
            insideThink = false;
            cleanDelta = cleanDelta.split('</think>').slice(1).join('');
          } else {
            continue;
          }
        }

        if (cleanDelta) {
          fullText += cleanDelta;
          onToken?.(cleanDelta);
        }
      } catch {
        // Ignore partial chunk lines
      }
    }
  }

  return { rawText: fullText, blocks: collectedBlocks, provider: 'groq' };
}

async function runAnthropicWithToolsAndStream({
  systemPrompt,
  messages,
  userId,
  onToolStart,
  onToolResult,
  onToken,
}) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY.trim() });
  const model = env.LLM_MODEL_CHAT || 'claude-sonnet-4-20250514';
  const tools = toAnthropicTools(FINANCIAL_TOOLS_DEFINITIONS);
  const collectedBlocks = [];
  const workingMessages = messages.map((m) => ({ role: m.role, content: m.content }));

  for (let round = 0; round < 4; round += 1) {
    const stream = client.messages.stream({
      model,
      max_tokens: 1200,
      temperature: 0.25,
      system: systemPrompt,
      messages: workingMessages,
      tools,
    });

    let roundText = '';
    stream.on('text', (delta) => {
      roundText += delta;
      onToken?.(delta);
    });

    const finalMsg = await stream.finalMessage();
    const toolUses = (finalMsg.content || []).filter((b) => b.type === 'tool_use');

    if (toolUses.length === 0) {
      return { rawText: roundText, blocks: collectedBlocks, provider: 'anthropic' };
    }

    workingMessages.push({ role: 'assistant', content: finalMsg.content });
    const toolResults = [];
    for (const tu of toolUses) {
      const label = TOOL_STATUS_LABELS[tu.name] || `Checking ${tu.name}...`;
      onToolStart?.({ name: tu.name, label });
      const { data, block } = await executeFinancialTool(userId, tu.name, tu.input);
      if (block) collectedBlocks.push(block);
      onToolResult?.({ name: tu.name, label, hasBlock: Boolean(block) });
      toolResults.push({
        type: 'tool_result',
        tool_use_id: tu.id,
        content: JSON.stringify(data),
      });
    }
    workingMessages.push({ role: 'user', content: toolResults });
  }

  return { rawText: '', blocks: collectedBlocks, provider: 'anthropic' };
}

/**
 * Provider-agnostic streaming chat runner (Groq primary per user request, Anthropic fallback/swappable).
 */
export async function streamAssistantTurn(params) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);

  try {
    if (isGroqConfigured()) {
      return await runGroqWithToolsAndStream({ ...params, signal: controller.signal });
    }
    if (isAnthropicConfigured()) {
      return await runAnthropicWithToolsAndStream(params);
    }
    throw new Error('NO_AI_PROVIDER_CONFIGURED');
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fast JSON/text helper for 3-5 word titles, rolling summaries, and long-term memory extraction.
 */
export async function callFastUtilityLlm({ systemPrompt, userPrompt, expectJson = false, maxTokens = 280 }) {
  if (isGroqConfigured()) {
    if (expectJson) {
      return callGroqChatJson({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        model: env.GROQ_MODEL_FAST || 'qwen/qwen3.8-27b',
        temperature: 0.2,
        maxTokens,
      });
    }
    const resp = await fetch(GROQ_CHAT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GROQ_API_KEY.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.GROQ_MODEL_FAST || 'qwen/qwen3.8-27b',
        temperature: 0.3,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!resp.ok) throw new Error(`Groq utility failed ${resp.status}`);
    const j = await resp.json();
    return stripThinkBlocks(j?.choices?.[0]?.message?.content || '').trim();
  }

  if (isAnthropicConfigured()) {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY.trim() });
    const resp = await client.messages.create({
      model: env.LLM_MODEL_FAST || 'claude-haiku-4-5-20251001',
      max_tokens: maxTokens,
      temperature: 0.2,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });
    const text = resp.content?.find((b) => b.type === 'text')?.text || '';
    if (expectJson) {
      return JSON.parse(extractJsonFromLlmText(text));
    }
    return text.trim();
  }

  return null;
}
