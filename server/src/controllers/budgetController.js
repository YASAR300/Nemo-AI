import * as budgetService from '../services/budgetService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getBudget = asyncHandler(async (req, res) => {
  const data = await budgetService.getBudgetForMonth(req.user.id, req.query.month);
  return res.status(200).json(data);
});

export const upsertBudget = asyncHandler(async (req, res) => {
  const data = await budgetService.upsertBudgetForMonth(req.user.id, req.params.month, req.body);
  return res.status(200).json(data);
});

export const suggestBudget = asyncHandler(async (req, res) => {
  const data = await budgetService.suggestBudgetForMonth(req.user.id, req.query.month);
  return res.status(200).json(data);
});
