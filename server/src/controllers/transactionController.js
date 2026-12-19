import * as transactionService from '../services/transactionService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listTransactions = asyncHandler(async (req, res) => {
  const data = await transactionService.listTransactions(req.user.id, req.query);
  return res.status(200).json(data);
});

export const getSummary = asyncHandler(async (req, res) => {
  const data = await transactionService.getTransactionSummary(req.user.id, req.query);
  return res.status(200).json(data);
});

export const createTransaction = asyncHandler(async (req, res) => {
  const data = await transactionService.createTransaction(req.user.id, req.body);
  return res.status(201).json(data);
});

export const updateTransaction = asyncHandler(async (req, res) => {
  const data = await transactionService.updateTransaction(req.user.id, req.params.id, req.body);
  return res.status(200).json(data);
});

export const deleteTransaction = asyncHandler(async (req, res) => {
  const data = await transactionService.deleteTransaction(req.user.id, req.params.id);
  return res.status(200).json(data);
});
