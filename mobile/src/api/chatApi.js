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

/**
 * Open an SSE streaming request via expo/fetch (supports React Native ReadableStream).
 * Retries once automatically after refreshing expired JWT via apiClient.
 */
export async function streamChatMessage({
  conversationId,
  content,
  contextNote,
  signal,
  onEvent,
}) {
  const attemptFetch = async (forceRefresh = false) => {
    if (forceRefresh) {
      await apiClient.get('/auth/me');
    }
    const token = await getAccessToken();
    return expoFetch(`${API_BASE_URL}/chat/conversations/${conversationId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        content,
        ...(contextNote ? { contextNote } : {}),
      }),
      signal,
    });
  };

  let response = await attemptFetch(false);
  if (response.status === 401) {
    response = await attemptFetch(true);
  }

  if (!response.ok) {
    let message = 'Nemo could not respond right now. Please try again.';
    try {
      const errJson = await response.json();
      message = errJson?.error?.message || message;
    } catch {
      // Fallback to default message
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  if (!response.body) {
    throw new Error('Streaming is not supported by this response.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchFrame = (rawFrame) => {
    const lines = rawFrame.split('\n');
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
      // Ignore malformed trailing frame
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split('\n\n');
      buffer = frames.pop() || '';
      for (const frame of frames) {
        if (frame.trim()) dispatchFrame(frame);
      }
    }
    if (buffer.trim()) {
      dispatchFrame(buffer);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore lock release errors
    }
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
