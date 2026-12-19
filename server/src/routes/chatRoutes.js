import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as chatController from '../controllers/chatController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  conversationIdSchema,
  createConversationSchema,
  listConversationsSchema,
  memoryIdSchema,
  renameConversationSchema,
  sendMessageSchema,
} from '../validators/chatValidators.js';

const router = Router();

const chatMessageRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 35,
  keyGenerator: (req) => req.user?.id || req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Nemo needs a quick breather — try again in a few minutes.',
      details: null,
    },
  },
});

router.use(requireAuth);

router.post('/chat/conversations', validate(createConversationSchema), chatController.createConversation);
router.get('/chat/conversations', validate(listConversationsSchema), chatController.listConversations);
router.get('/chat/conversations/:id/messages', validate(conversationIdSchema), chatController.getMessages);
router.patch('/chat/conversations/:id', validate(renameConversationSchema), chatController.renameConversation);
router.delete('/chat/conversations/:id', validate(conversationIdSchema), chatController.deleteConversation);
router.delete('/chat/conversations', chatController.clearAllConversations);

router.post(
  '/chat/conversations/:id/messages',
  chatMessageRateLimiter,
  validate(sendMessageSchema),
  chatController.sendMessageStream
);

router.get('/chat/memories', chatController.listMemories);
router.delete('/chat/memories/:id', validate(memoryIdSchema), chatController.deleteMemory);

export default router;
