import * as notificationService from '../services/notificationService.js';
import { generateWeeklyRecap } from '../services/recapService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getPreferences = asyncHandler(async (req, res) => {
  const data = await notificationService.getPreferences(req.user.id);
  return res.status(200).json(data);
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const data = await notificationService.updatePreferences(req.user.id, req.body);
  return res.status(200).json(data);
});

export const registerToken = asyncHandler(async (req, res) => {
  const data = await notificationService.registerPushToken(req.user.id, req.body);
  return res.status(200).json(data);
});

export const unregisterToken = asyncHandler(async (req, res) => {
  const data = await notificationService.unregisterPushToken(req.user.id, req.body || {});
  return res.status(200).json(data);
});

export const listNotifications = asyncHandler(async (req, res) => {
  const data = await notificationService.listNotifications(req.user.id, req.query);
  return res.status(200).json(data);
});

export const markRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markNotificationRead(req.user.id, req.params.id);
  return res.status(200).json(data);
});

export const markAllRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllNotificationsRead(req.user.id);
  return res.status(200).json(data);
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const data = await notificationService.deleteNotification(req.user.id, req.params.id);
  return res.status(200).json(data);
});

export const sendTest = asyncHandler(async (req, res) => {
  const data = await notificationService.sendTestNotification(req.user.id);
  return res.status(200).json(data);
});

export const getWeeklyRecap = asyncHandler(async (req, res) => {
  const recap = await generateWeeklyRecap(req.user.id);
  return res.status(200).json({ recap });
});
