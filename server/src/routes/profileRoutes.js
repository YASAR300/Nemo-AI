import { Router } from 'express';
import * as profileController from '../controllers/profileController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createDebtSchema,
  createGoalSchema,
  createIncomeSourceSchema,
  createRecurringItemSchema,
  deleteByIdSchema,
  goalContributionSchema,
  listPaginatedSchema,
  markIncomeReceivedSchema,
  onboardingCompleteSchema,
  onboardingProgressSchema,
  updateDebtSchema,
  updateGoalSchema,
  updateIncomeSourceSchema,
  updateProfileSchema,
  updateRecurringItemSchema,
  voiceOnboardingTurnSchema,
  voiceTtsSchema,
} from '../validators/profileValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/profile', profileController.getProfile);
router.patch('/profile', validate(updateProfileSchema), profileController.updateProfile);
router.get('/financial-profile', profileController.getFinancialProfile);

router.get('/income-sources', validate(listPaginatedSchema), profileController.listIncomeSources);
router.post('/income-sources', validate(createIncomeSourceSchema), profileController.createIncomeSource);
router.patch('/income-sources/:id', validate(updateIncomeSourceSchema), profileController.updateIncomeSource);
router.delete('/income-sources/:id', validate(deleteByIdSchema), profileController.deleteIncomeSource);
router.post(
  '/income-sources/:id/mark-received',
  validate(markIncomeReceivedSchema),
  profileController.markIncomeReceived
);

router.get('/recurring-items', validate(listPaginatedSchema), profileController.listRecurringItems);
router.post('/recurring-items', validate(createRecurringItemSchema), profileController.createRecurringItem);
router.patch('/recurring-items/:id', validate(updateRecurringItemSchema), profileController.updateRecurringItem);
router.delete('/recurring-items/:id', validate(deleteByIdSchema), profileController.deleteRecurringItem);

router.get('/debts', validate(listPaginatedSchema), profileController.listDebts);
router.post('/debts', validate(createDebtSchema), profileController.createDebt);
router.patch('/debts/:id', validate(updateDebtSchema), profileController.updateDebt);
router.delete('/debts/:id', validate(deleteByIdSchema), profileController.deleteDebt);

router.get('/goals', validate(listPaginatedSchema), profileController.listGoals);
router.post('/goals', validate(createGoalSchema), profileController.createGoal);
router.get('/goals/:id', validate(deleteByIdSchema), profileController.getGoalDetails);
router.patch('/goals/:id', validate(updateGoalSchema), profileController.updateGoal);
router.delete('/goals/:id', validate(deleteByIdSchema), profileController.deleteGoal);
router.post(
  '/goals/:id/contributions',
  validate(goalContributionSchema),
  profileController.addGoalContribution
);

router.patch(
  '/onboarding/progress',
  validate(onboardingProgressSchema),
  profileController.updateOnboardingProgress
);
router.post(
  '/onboarding/complete',
  validate(onboardingCompleteSchema),
  profileController.completeOnboarding
);
router.post(
  '/onboarding/voice/turn',
  validate(voiceOnboardingTurnSchema),
  profileController.voiceOnboardingTurn
);
router.post(
  '/onboarding/voice/tts',
  validate(voiceTtsSchema),
  profileController.voiceOnboardingTts
);

export default router;
