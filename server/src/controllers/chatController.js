import * as chatService from '../services/ai/chatService.js';
import * as memoryService from '../services/ai/memoryService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createConversation = asyncHandler(async (req, res) => {
  const conversation = await chatService.createConversation(req.user.id, req.body);
  return res.status(201).json({ conversation });
});

export const listConversations = asyncHandler(async (req, res) => {
  const data = await chatService.listConversations(req.user.id, req.query);
  return res.status(200).json(data);
});

export const getMessages = asyncHandler(async (req, res) => {
  const data = await chatService.getConversationMessages(req.user.id, req.params.id);
  return res.status(200).json(data);
});

export const renameConversation = asyncHandler(async (req, res) => {
  const data = await chatService.renameConversation(req.user.id, req.params.id, req.body.title);
  return res.status(200).json(data);
});

export const deleteConversation = asyncHandler(async (req, res) => {
  const data = await chatService.deleteConversation(req.user.id, req.params.id);
  return res.status(200).json(data);
});

export const clearAllConversations = asyncHandler(async (req, res) => {
  const data = await chatService.clearAllConversations(req.user.id);
  return res.status(200).json(data);
});

export const sendMessageStream = asyncHandler(async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event, payload) => {
    if (res.writableEnded) return;
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    await chatService.streamChatMessageTurn({
      userId: req.user.id,
      conversationId: req.params.id,
      content: req.body.content,
      contextNote: req.body.contextNote,
      sendEvent,
    });
  } catch (err) {
    sendEvent('error', {
      code: err?.code || 'CHAT_ERROR',
      message: err?.message || 'Could not complete chat turn.',
    });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

export const listMemories = asyncHandler(async (req, res) => {
  const items = await memoryService.listActiveMemories(req.user.id);
  return res.status(200).json({ items });
});

export const deleteMemory = asyncHandler(async (req, res) => {
  const data = await memoryService.deleteMemory(req.user.id, req.params.id);
  return res.status(200).json(data);
});
