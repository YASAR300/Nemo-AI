import { z } from 'zod';

const timeHHMM = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM (24-hour)')
  .nullable()
  .optional();

export const registerTokenSchema = {
  body: z.object({
    expoPushToken: z.string().min(10).max(255),
    platform: z.enum(['ios', 'android', 'web']).optional().default('android'),
    deviceName: z.string().max(120).optional(),
  }),
};

export const unregisterTokenSchema = {
  body: z
    .object({
      expoPushToken: z.string().min(10).max(255).optional(),
    })
    .optional()
    .default({}),
};

export const updateNotificationPrefsSchema = {
  body: z
    .object({
      enabled: z.boolean().optional(),
      budgetAlerts: z.boolean().optional(),
      billReminders: z.boolean().optional(),
      paydayCheckins: z.boolean().optional(),
      goalMilestones: z.boolean().optional(),
      weeklyDigest: z.boolean().optional(),
      monthlyBudgetReminder: z.boolean().optional(),
      goalReminderFrequency: z.enum(['weekly', 'monthly', 'off']).optional(),
      monthlySummary: z.boolean().optional(),
      dailyCheckin: z.boolean().optional(),
      dailyCheckinTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
      alertThresholdPct: z.coerce.number().int().min(50).max(100).optional(),
      statementReady: z.boolean().optional(),
      quietHoursStart: timeHHMM,
      quietHoursEnd: timeHHMM,
    })
    .refine((obj) => Object.keys(obj).length > 0, {
      message: 'At least one preference field is required',
    }),
};

export const listNotificationsSchema = {
  query: z.object({
    limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  }),
};

export const idParamSchema = {
  params: z.object({
    id: z.string().uuid('Valid notification UUID required'),
  }),
};
