import { z } from 'zod';

const uuidParam = z.object({
  id: z.string().uuid('Invalid id'),
});

export const createConversationSchema = {
  body: z
    .object({
      title: z.string().trim().max(80).optional(),
    })
    .optional()
    .default({}),
};

export const listConversationsSchema = {
  query: z.object({
    search: z.string().trim().max(120).optional(),
  }),
};

export const conversationIdSchema = {
  params: uuidParam,
};

export const renameConversationSchema = {
  params: uuidParam,
  body: z.object({
    title: z.string().trim().min(1, 'Title cannot be empty').max(80),
  }),
};

export const sendMessageSchema = {
  params: uuidParam,
  body: z.object({
    content: z.string().trim().min(1, 'Message cannot be empty').max(2000),
    contextNote: z.string().trim().max(400).optional(),
  }),
};

export const memoryIdSchema = {
  params: uuidParam,
};
