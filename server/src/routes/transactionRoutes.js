import { Router } from 'express';
import * as transactionController from '../controllers/transactionController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createTransactionSchema,
  deleteTransactionSchema,
  listTransactionsSchema,
  transactionSummarySchema,
  updateTransactionSchema,
} from '../validators/transactionValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/transactions/summary', validate(transactionSummarySchema), transactionController.getSummary);
router.get('/transactions', validate(listTransactionsSchema), transactionController.listTransactions);
router.post('/transactions', validate(createTransactionSchema), transactionController.createTransaction);
router.patch('/transactions/:id', validate(updateTransactionSchema), transactionController.updateTransaction);
router.delete('/transactions/:id', validate(deleteTransactionSchema), transactionController.deleteTransaction);

export default router;
