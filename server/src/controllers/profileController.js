import * as goalService from '../services/goalService.js';
import * as profileService from '../services/profileService.js';
import { synthesizeNemoVoice } from '../services/voice/ttsService.js';
import { processVoiceOnboardingTurn } from '../services/voice/voiceOnboardingService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination.js';

export const getProfile = asyncHandler(async (req, res) => {
  const data = await profileService.getProfile(req.user.id);
  return res.status(200).json(data);
});

export const updateProfile = asyncHandler(async (req, res) => {
  const data = await profileService.updateProfile(req.user.id, req.body);
  return res.status(200).json(data);
});

export const getFinancialProfile = asyncHandler(async (req, res) => {
  const data = await profileService.getFinancialProfile(req.user.id);
  return res.status(200).json(data);
});

export const listIncomeSources = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const { items, total } = await profileService.listIncomeSources(req.user.id, pagination);
  return res.status(200).json(buildPaginatedResponse(items, total, pagination));
});

export const createIncomeSource = asyncHandler(async (req, res) => {
  const item = await profileService.createIncomeSource(req.user.id, req.body);
  return res.status(201).json({ item });
});

export const updateIncomeSource = asyncHandler(async (req, res) => {
  const item = await profileService.updateIncomeSource(req.user.id, req.params.id, req.body);
  return res.status(200).json({ item });
});

export const deleteIncomeSource = asyncHandler(async (req, res) => {
  const data = await profileService.deleteIncomeSource(req.user.id, req.params.id);
  return res.status(200).json(data);
});

export const markIncomeReceived = asyncHandler(async (req, res) => {
  const data = await profileService.markIncomeReceived(req.user.id, req.params.id, req.body);
  return res.status(201).json(data);
});

export const listRecurringItems = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const { items, total } = await profileService.listRecurringItems(req.user.id, pagination);
  return res.status(200).json(buildPaginatedResponse(items, total, pagination));
});

export const createRecurringItem = asyncHandler(async (req, res) => {
  const item = await profileService.createRecurringItem(req.user.id, req.body);
  return res.status(201).json({ item });
});

export const updateRecurringItem = asyncHandler(async (req, res) => {
  const item = await profileService.updateRecurringItem(req.user.id, req.params.id, req.body);
  return res.status(200).json({ item });
});

export const deleteRecurringItem = asyncHandler(async (req, res) => {
  const data = await profileService.deleteRecurringItem(req.user.id, req.params.id);
  return res.status(200).json(data);
});

export const listDebts = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const { items, total } = await profileService.listDebts(req.user.id, pagination);
  return res.status(200).json(buildPaginatedResponse(items, total, pagination));
});

export const createDebt = asyncHandler(async (req, res) => {
  const item = await profileService.createDebt(req.user.id, req.body);
  return res.status(201).json({ item });
});

export const updateDebt = asyncHandler(async (req, res) => {
  const item = await profileService.updateDebt(req.user.id, req.params.id, req.body);
  return res.status(200).json({ item });
});

export const deleteDebt = asyncHandler(async (req, res) => {
  const data = await profileService.deleteDebt(req.user.id, req.params.id);
  return res.status(200).json(data);
});

export const updateOnboardingProgress = asyncHandler(async (req, res) => {
  const data = await profileService.updateOnboardingProgress(req.user.id, req.body);
  return res.status(200).json(data);
});

export const completeOnboarding = asyncHandler(async (req, res) => {
  const data = await profileService.completeOnboarding(req.user.id, req.body);
  return res.status(200).json(data);
});

export const voiceOnboardingTurn = asyncHandler(async (req, res) => {
  const data = await processVoiceOnboardingTurn(req.user.id, req.body);
  return res.status(200).json(data);
});

export const voiceOnboardingTts = asyncHandler(async (req, res) => {
  const data = await synthesizeNemoVoice(req.body);
  return res.status(200).json(data);
});

export const listGoals = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const { items, total } = await goalService.listGoals(req.user.id, pagination);
  return res.status(200).json(buildPaginatedResponse(items, total, pagination));
});

export const createGoal = asyncHandler(async (req, res) => {
  const item = await goalService.createGoal(req.user.id, req.body);
  return res.status(201).json({ item });
});

export const updateGoal = asyncHandler(async (req, res) => {
  const item = await goalService.updateGoal(req.user.id, req.params.id, req.body);
  return res.status(200).json({ item });
});

export const deleteGoal = asyncHandler(async (req, res) => {
  const data = await goalService.deleteGoal(req.user.id, req.params.id);
  return res.status(200).json(data);
});

export const getGoalDetails = asyncHandler(async (req, res) => {
  const data = await goalService.getGoalWithContributions(req.user.id, req.params.id);
  return res.status(200).json(data);
});

export const addGoalContribution = asyncHandler(async (req, res) => {
  const data = await goalService.addGoalContribution(req.user.id, req.params.id, req.body);
  return res.status(201).json(data);
});
