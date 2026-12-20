import { fetch as expoFetch } from 'expo/fetch';
import { getAccessToken } from '@/utils/tokenStorage';
import { apiClient, API_BASE_URL, unwrapResponse } from './client';

/**
 * List conversations, optionally filtered by search query.
 */
export async function listConversations(search = '') {
  const params = {};
  if (search && search.trim()) params.search = search.trim();
  const data = await unwrapResponse(apiClient.get('/chat/conversations', { params }));
  return data.items || data.conversations || [];
}

/**
 * Create a new conversation with optional title/initialContext.
 */
export async function createConversation(payload = {}) {
  const data = await unwrapResponse(apiClient.post('/chat/conversations', payload));
  return data.conversation;
}

/**
 * Load messages and conversation metadata for an active chat.
 */
export async function getConversationMessages(conversationId) {
  const data = await unwrapResponse(
    apiClient.get(`/chat/conversations/${conversationId}/messages`)
  );
  return data;
}

/**
 * Rename a conversation.
 */
export async function renameConversation(conversationId, title) {
  const data = await unwrapResponse(
    apiClient.patch(`/chat/conversations/${conversationId}`, { title })
  );
  return data.conversation;
}

/**
 * Delete a single conversation.
 */
export async function deleteConversation(conversationId) {
  return unwrapResponse(apiClient.delete(`/chat/conversations/${conversationId}`));
}

/**
 * Delete all conversations for the current user.
 */
export async function deleteAllConversations() {
  return unwrapResponse(apiClient.delete('/chat/conversations'));
}

/**
 * List extracted durable user memories.
 */
export async function listChatMemories() {
  const data = await unwrapResponse(apiClient.get('/chat/memories'));
  return data.items || data.memories || [];
}

/**
 * Delete a specific long-term memory.
 */
export async function deleteChatMemory(memoryId) {
  return unwrapResponse(apiClient.delete(`/chat/memories/${memoryId}`));
}

function createUtf8Decoder() {
  if (typeof TextDecoder === 'function') {
    try {
      const dec = new TextDecoder('utf-8');
      return (bytes) => dec.decode(bytes, { stream: true });
    } catch {
      // Fallback below
    }
  }
  return (bytes) => {
    let out = '';
    for (let i = 0; i < bytes.length; i += 1) {
      out += String.fromCharCode(bytes[i]);
    }
    try {
      return decodeURIComponent(escape(out));
    } catch {
      return out;
    }
  };
}

function createSseFrameDispatcher(onEvent) {
  let buffer = '';

  const dispatchFrame = (rawFrame) => {
    const normalized = rawFrame.replace(/\r\n/g, '\n');
    const lines = normalized.split('\n');
    let eventName = 'message';
    const dataLines = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    try {
      const parsed = JSON.parse(rawData);
      onEvent?.(eventName, parsed);
    } catch {
      // Ignore malformed frame
    }
  };

  return {
    pushText(chunkText) {
      if (!chunkText) return;
      buffer += chunkText.replace(/\r\n/g, '\n');
      const frames = buffer.split('\n\n');
      buffer = frames.pop() || '';
      for (const frame of frames) {
        if (frame.trim()) dispatchFrame(frame);
      }
    },
    flush() {
      if (buffer.trim()) {
        dispatchFrame(buffer);
      }
      buffer = '';
    },
  };
}

async function streamWithXhr({
  url,
  token,
  payloadStr,
  signal,
  onEvent,
}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const parser = createSseFrameDispatcher(onEvent);
    let seenLen = 0;
    let settled = false;

    const finishError = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const onAbort = () => {
      try {
        xhr.abort();
      } catch {
        // Ignore abort errors
      }
      const abortErr = new Error('Aborted');
      abortErr.name = 'AbortError';
      finishError(abortErr);
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener?.('abort', onAbort, { once: true });
    }

    const drainIncremental = () => {
      const fullText = xhr.responseText || '';
      if (fullText.length > seenLen) {
        const delta = fullText.slice(seenLen);
        seenLen = fullText.length;
        parser.pushText(delta);
      }
    };

    xhr.open('POST', url, true);
    xhr.timeout = 45000;
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Accept', 'text/event-stream');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.onprogress = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        drainIncremental();
      }
    };

    xhr.onload = () => {
      signal?.removeEventListener?.('abort', onAbort);
      if (settled) return;

      if (xhr.status >= 200 && xhr.status < 300) {
        drainIncremental();
        parser.flush();
        settled = true;
        resolve();
        return;
      }

      let message = 'Nemo could not respond right now. Please try again.';
      try {
        const errJson = JSON.parse(xhr.responseText || '{}');
        message = errJson?.error?.message || message;
      } catch {
        // Ignore non-JSON error text
      }
      const err = new Error(message);
      err.status = xhr.status;
      finishError(err);
    };

    xhr.onerror = () => {
      signal?.removeEventListener?.('abort', onAbort);
      finishError(new Error('Network error while connecting to Nemo.'));
    };

    xhr.ontimeout = () => {
      signal?.removeEventListener?.('abort', onAbort);
      finishError(new Error('Request timed out. Please try again.'));
    };

    xhr.send(payloadStr);
  });
}

async function streamWithExpoFetch({
  url,
  token,
  payloadStr,
  signal,
  onEvent,
}) {
  const response = await expoFetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: payloadStr,
    signal,
  });

  if (!response.ok) {
    let message = 'Nemo could not respond right now. Please try again.';
    try {
      const errJson = await response.json();
      message = errJson?.error?.message || message;
    } catch {
      // Fallback
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  if (!response.body || typeof response.body.getReader !== 'function') {
    const unsupportedErr = new Error('Streaming reader unavailable');
    unsupportedErr.canFallbackToXhr = true;
    throw unsupportedErr;
  }

  const reader = response.body.getReader();
  const decode = createUtf8Decoder();
  const parser = createSseFrameDispatcher(onEvent);

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.pushText(decode(value));
    }
    parser.flush();
  } finally {
    try {
      reader.releaseLock?.();
    } catch {
      // Ignore release errors
    }
  }
}

/**
 * Open an SSE streaming request via expo/fetch (with transparent XMLHttpRequest progressive fallback
 * on Hermes builds where ReadableStream/TextDecoder is unsupported) and automatic 401 refresh retry.
 */
export async function streamChatMessage({
  conversationId,
  content,
  contextNote,
  signal,
  onEvent,
}) {
  const url = `${API_BASE_URL}/chat/conversations/${conversationId}/messages`;
  const payloadStr = JSON.stringify({
    content,
    ...(contextNote ? { contextNote } : {}),
  });

  const runOnce = async (forceRefresh = false) => {
    if (forceRefresh) {
      await apiClient.get('/auth/me');
    }
    const token = await getAccessToken();

    let receivedAnyEvent = false;
    const trackedOnEvent = (evName, payload) => {
      receivedAnyEvent = true;
      onEvent?.(evName, payload);
    };

    const canUseExpoFetch =
      typeof expoFetch === 'function' && typeof ReadableStream === 'function';

    if (canUseExpoFetch) {
      try {
        await streamWithExpoFetch({
          url,
          token,
          payloadStr,
          signal,
          onEvent: trackedOnEvent,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError' || err?.status || receivedAnyEvent) {
          throw err;
        }
        // Runtime compatibility issue in expo/fetch before response started -> use XHR progressive SSE
      }
    }

    await streamWithXhr({
      url,
      token,
      payloadStr,
      signal,
      onEvent: trackedOnEvent,
    });
  };

  try {
    await runOnce(false);
  } catch (err) {
    if (err?.status === 401) {
      await runOnce(true);
      return;
    }
    throw err;
  }
}

export const chatApi = {
  listConversations,
  createConversation,
  getConversationMessages,
  renameConversation,
  deleteConversation,
  deleteAllConversations,
  listChatMemories,
  deleteChatMemory,
  streamChatMessage,
};
