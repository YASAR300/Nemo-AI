import { Router } from 'express';
import * as notificationController from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listNotificationsSchema,
  registerTokenSchema,
  unregisterTokenSchema,
  updateNotificationPrefsSchema,
} from '../validators/notificationValidators.js';

const router = Router();
router.use(requireAuth);

router.get('/notifications', validate(listNotificationsSchema), notificationController.listNotifications);
router.post('/notifications/read-all', notificationController.markAllRead);
router.get('/notifications/preferences', notificationController.getPreferences);
router.patch(
  '/notifications/preferences',
  validate(updateNotificationPrefsSchema),
  notificationController.updatePreferences
);
router.post('/notifications/token', validate(registerTokenSchema), notificationController.registerToken);
router.delete(
  '/notifications/token',
  validate(unregisterTokenSchema),
  notificationController.unregisterToken
);
router.post('/notifications/test', notificationController.sendTest);
router.patch('/notifications/:id/read', validate(idParamSchema), notificationController.markRead);
router.delete('/notifications/:id', validate(idParamSchema), notificationController.deleteNotification);

router.get('/insights/weekly-recap', notificationController.getWeeklyRecap);

export default router;
