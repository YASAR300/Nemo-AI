import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as authController from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  googleTokenSchema,
  loginSchema,
  logoutSchema,
  refreshSchema,
  signupSchema,
} from '../validators/authValidators.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please wait a few minutes.',
      details: null,
    },
  },
});

router.post('/signup', authLimiter, validate(signupSchema), authController.signup);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/refresh', authLimiter, validate(refreshSchema), authController.refresh);
router.post('/logout', validate(logoutSchema), authController.logout);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), authController.forgotPassword);
router.get('/google/config', authController.googleConfig);
router.get('/google/start', authLimiter, authController.googleStart);
router.get('/google/callback', authController.googleCallback);
router.post('/google', authLimiter, validate(googleTokenSchema), authController.googleTokenLogin);
router.get('/me', requireAuth, authController.me);
router.post(
  '/change-password',
  requireAuth,
  authLimiter,
  validate(changePasswordSchema),
  authController.changePassword
);
router.patch(
  '/email',
  requireAuth,
  authLimiter,
  validate(changeEmailSchema),
  authController.changeEmail
);
router.get('/export', requireAuth, authController.exportData);
router.delete('/account', requireAuth, validate(deleteAccountSchema), authController.deleteAccount);

export default router;
