import { Router } from 'express';
import * as budgetController from '../controllers/budgetController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  getBudgetSchema,
  suggestBudgetSchema,
  upsertBudgetSchema,
} from '../validators/budgetValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/budgets/suggest', validate(suggestBudgetSchema), budgetController.suggestBudget);
router.get('/budgets', validate(getBudgetSchema), budgetController.getBudget);
router.put('/budgets/:month', validate(upsertBudgetSchema), budgetController.upsertBudget);

export default router;
