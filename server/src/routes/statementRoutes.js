import { Router } from 'express';
import multer from 'multer';
import {
  bulkPatchStagedTransactions,
  getStatementById,
  getStatementCategories,
  getStatements,
  patchStagedTransaction,
  postConfirmStatement,
  postStagedTransaction,
  removeStagedTransaction,
  removeStatement,
  retryStatementPassword,
  uploadStatement,
} from '../controllers/statementController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../utils/errors.js';
import {
  addStagedTransactionSchema,
  bulkUpdateStagedTransactionsSchema,
  confirmStatementSchema,
  deleteStagedTransactionSchema,
  retryPasswordSchema,
  statementIdSchema,
  updateStagedTransactionSchema,
} from '../validators/statementValidators.js';

const MAX_STATEMENT_BYTES = 10 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_STATEMENT_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime =
      file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
    const isPdfExt = String(file.originalname || '').toLowerCase().endsWith('.pdf');
    if (isPdfMime || isPdfExt) {
      return cb(null, true);
    }
    return cb(
      new AppError({
        statusCode: 400,
        code: 'NOT_A_PDF',
        message: 'Only PDF bank statements are allowed.',
      })
    );
  },
});

const router = Router();
router.use(requireAuth);

router.get('/categories', getStatementCategories);
router.get('/statements', getStatements);
router.post('/statements', upload.single('file'), uploadStatement);
router.get('/statements/:id', validate(statementIdSchema), getStatementById);
router.post('/statements/:id/retry', validate(retryPasswordSchema), retryStatementPassword);
router.patch(
  '/statements/:id/transactions/bulk',
  validate(bulkUpdateStagedTransactionsSchema),
  bulkPatchStagedTransactions
);
router.post(
  '/statements/:id/transactions',
  validate(addStagedTransactionSchema),
  postStagedTransaction
);
router.patch(
  '/statements/:id/transactions/:txId',
  validate(updateStagedTransactionSchema),
  patchStagedTransaction
);
router.delete(
  '/statements/:id/transactions/:txId',
  validate(deleteStagedTransactionSchema),
  removeStagedTransaction
);
router.post('/statements/:id/confirm', validate(confirmStatementSchema), postConfirmStatement);
router.delete('/statements/:id', validate(statementIdSchema), removeStatement);

export default router;
