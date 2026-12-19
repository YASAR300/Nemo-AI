import {
  addStatementTransaction,
  bulkUpdateStatementTransactions,
  confirmStatement,
  createStatementFromUpload,
  deleteStatement,
  deleteStatementTransaction,
  getStatementDetails,
  listCategories,
  listStatements,
  retryStatementWithPassword,
  updateStatementTransaction,
} from '../services/statement/statementService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const uploadStatement = asyncHandler(async (req, res) => {
  const password = req.body?.password ? String(req.body.password) : null;
  const statement = await createStatementFromUpload(req.user.id, req.file, { password });
  res.status(202).json({ statement });
});

export const retryStatementPassword = asyncHandler(async (req, res) => {
  const statement = await retryStatementWithPassword(
    req.user.id,
    req.params.id,
    req.body.password
  );
  res.status(202).json({ statement });
});

export const getStatements = asyncHandler(async (req, res) => {
  const statements = await listStatements(req.user.id);
  res.json({ statements });
});

export const getStatementCategories = asyncHandler(async (req, res) => {
  const categories = await listCategories(req.user.id);
  res.json({ categories });
});

export const getStatementById = asyncHandler(async (req, res) => {
  const data = await getStatementDetails(req.user.id, req.params.id);
  res.json(data);
});

export const patchStagedTransaction = asyncHandler(async (req, res) => {
  const transaction = await updateStatementTransaction(
    req.user.id,
    req.params.id,
    req.params.txId,
    req.body
  );
  res.json({ transaction });
});

export const bulkPatchStagedTransactions = asyncHandler(async (req, res) => {
  const result = await bulkUpdateStatementTransactions(
    req.user.id,
    req.params.id,
    req.body
  );
  res.json(result);
});

export const postStagedTransaction = asyncHandler(async (req, res) => {
  const transaction = await addStatementTransaction(req.user.id, req.params.id, req.body);
  res.status(201).json({ transaction });
});

export const removeStagedTransaction = asyncHandler(async (req, res) => {
  const result = await deleteStatementTransaction(
    req.user.id,
    req.params.id,
    req.params.txId
  );
  res.json(result);
});

export const postConfirmStatement = asyncHandler(async (req, res) => {
  const result = await confirmStatement(req.user.id, req.params.id, req.body);
  res.json(result);
});

export const removeStatement = asyncHandler(async (req, res) => {
  const result = await deleteStatement(req.user.id, req.params.id);
  res.json(result);
});
