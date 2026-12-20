import { z } from 'zod';

const uuidParam = z.object({
  id: z.string().uuid('Valid UUID id is required'),
});

const paginationQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .nullable()
  .optional();

export const updateProfileSchema = {
  body: z
    .object({
      name: z.string().trim().min(1).max(120).optional(),
      ageRange: z.enum(['18-24', '25-34', '35-44', '45-54', '55+']).nullable().optional(),
      employmentStatus: z
        .enum([
          'salaried',
          'self_employed',
          'freelancer',
          'student',
          'business_owner',
          'unemployed',
          'retired',
          'other',
        ])
        .nullable()
        .optional(),
      occupation: z.string().trim().max(120).nullable().optional(),
      currency: z.string().trim().min(3).max(5).toUpperCase().optional(),
      monthStartDay: z.coerce.number().int().min(1).max(28).optional(),
      challenges: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
      goalsSelected: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
      currentSavings: z.coerce.number().min(0).max(999999999999).optional(),
      analyticsOptIn: z.boolean().optional(),
      aiMemoryOptIn: z.boolean().optional(),
      hideBalancesOnHome: z.boolean().optional(),
      deleteStatementAfterParse: z.boolean().optional(),
      avatarExpression: z
        .enum(['happy', 'wave', 'saving', 'thinking', 'celebrating', 'wink', 'surprised', 'sleeping'])
        .optional(),
      themePreference: z.enum(['system', 'light', 'dark']).optional(),
      hapticsEnabled: z.boolean().optional(),
      reduceMotion: z.boolean().optional(),
      nemoVoiceEnabled: z.boolean().optional(),
    })
    .refine((obj) => Object.keys(obj).length > 0, {
      message: 'At least one profile field is required',
    }),
};

export const listPaginatedSchema = {
  query: paginationQuery,
};

export const createIncomeSourceSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    type: z
      .enum([
        'salary',
        'freelance',
        'business',
        'rental',
        'dividend',
        'investment',
        'gift',
        'bonus',
        'other',
      ])
      .default('salary'),
    amount: z.coerce.number().min(0).max(999999999999),
    frequency: z
      .enum(['one_time', 'weekly', 'biweekly', 'monthly', 'quarterly', 'yearly', 'irregular'])
      .default('monthly'),
    isPrimary: z.boolean().default(false),
    nextPayDate: dateStringSchema,
    source: z.enum(['onboarding_estimate', 'manual', 'statement']).default('manual'),
    isActive: z.boolean().default(true),
  }),
};

export const markIncomeReceivedSchema = {
  params: uuidParam,
  body: z
    .object({
      amount: z.coerce.number().positive('Amount must be greater than 0').max(999999999999).optional(),
      occurredOn: dateStringSchema,
      note: z.string().trim().max(300).optional(),
    })
    .optional()
    .default({}),
};

export const updateIncomeSourceSchema = {
  params: uuidParam,
  body: createIncomeSourceSchema.body.partial().refine((o) => Object.keys(o).length > 0, {
    message: 'At least one field is required',
  }),
};

export const deleteByIdSchema = {
  params: uuidParam,
};

export const createRecurringItemSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    categoryId: z.string().uuid().nullable().optional(),
    kind: z.enum(['rent', 'bill', 'subscription', 'emi', 'insurance', 'other']).default('bill'),
    amount: z.coerce.number().min(0).max(999999999999),
    frequency: z.enum(['weekly', 'biweekly', 'monthly', 'quarterly', 'yearly']).default('monthly'),
    nextDueDate: dateStringSchema,
    source: z.enum(['onboarding_estimate', 'manual', 'statement']).default('manual'),
    isActive: z.boolean().default(true),
  }),
};

export const updateRecurringItemSchema = {
  params: uuidParam,
  body: createRecurringItemSchema.body.partial().refine((o) => Object.keys(o).length > 0, {
    message: 'At least one field is required',
  }),
};

export const createDebtSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    balance: z.coerce.number().min(0).max(999999999999),
    monthlyPayment: z.coerce.number().min(0).max(999999999999).default(0),
    interestRate: z.coerce.number().min(0).max(100).nullable().optional(),
    dueDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
  }),
};

export const updateDebtSchema = {
  params: uuidParam,
  body: createDebtSchema.body.partial().refine((o) => Object.keys(o).length > 0, {
    message: 'At least one field is required',
  }),
};

export const onboardingProgressSchema = {
  body: z.object({
    step: z.coerce.number().int().min(0).max(50).optional(),
    mode: z.enum(['manual', 'voice', 'statement']).nullable().optional(),
    draft: z.record(z.unknown()).optional(),
    status: z.enum(['not_started', 'in_progress', 'completed', 'skipped']).optional(),
  }),
};

export const onboardingCompleteSchema = {
  body: z
    .object({
      mode: z.enum(['manual', 'voice', 'statement']).optional(),
      profile: updateProfileSchema.body.optional(),
      expenseEstimates: z
        .record(
          z.object({
            amount: z.coerce.number().min(0).max(999999999999).default(0),
            na: z.boolean().optional(),
          })
        )
        .optional(),
      majorPurchase: z
        .object({
          name: z.string().trim().min(1).max(120),
          targetAmount: z.coerce.number().positive().max(999999999999),
          targetDate: dateStringSchema,
        })
        .nullable()
        .optional(),
    })
    .optional()
    .default({}),
};

export const createGoalSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Goal name is required').max(120),
    icon: z.string().trim().max(40).optional(),
    color: z.string().trim().max(20).optional(),
    targetAmount: z.coerce.number().positive('Target amount must be positive').max(999999999999),
    currentAmount: z.coerce.number().min(0).max(999999999999).default(0),
    targetDate: dateStringSchema,
    monthlyContribution: z.coerce.number().min(0).max(999999999999).default(0),
    priority: z.coerce.number().int().min(1).max(20).default(1),
  }),
};

export const updateGoalSchema = {
  params: uuidParam,
  body: createGoalSchema.body
    .extend({
      status: z.enum(['active', 'paused', 'completed', 'archived']).optional(),
    })
    .partial()
    .refine((o) => Object.keys(o).length > 0, {
      message: 'At least one field is required',
    }),
};

export const goalContributionSchema = {
  params: uuidParam,
  body: z.object({
    amount: z.coerce
      .number()
      .refine((v) => Number.isFinite(v) && v !== 0, 'Amount must be non-zero'),
    note: z.string().trim().max(300).nullable().optional(),
    contributedOn: dateStringSchema,
  }),
};

export const voiceOnboardingTurnSchema = {
  body: z.object({
    sessionId: z.string().trim().min(1, 'sessionId is required').max(120),
    transcript: z.string().max(1500).optional().default(''),
    locale: z.enum(['en-IN', 'hi-IN', 'hinglish']).optional().default('en-IN'),
    init: z.boolean().optional().default(false),
    reset: z.boolean().optional().default(false),
  }),
};

export const voiceTtsSchema = {
  body: z.object({
    text: z.string().trim().min(1, 'Text is required').max(500),
    locale: z.enum(['en-IN', 'hi-IN', 'hinglish']).optional().default('en-IN'),
    speaker: z.string().trim().max(40).optional(),
    styleInstruct: z.string().trim().max(200).optional(),
  }),
};
