import { z } from 'zod';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format')
  .optional();

export const listTransactionsSchema = {
  query: z.object({
    cursor: z.string().max(400).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    type: z.enum(['expense', 'income']).optional(),
    categoryId: z.string().uuid().optional(),
    categorySlug: z.string().trim().max(60).optional(),
    dateFrom: dateStringSchema,
    dateTo: dateStringSchema,
    search: z.string().trim().max(120).optional(),
    minAmount: z.coerce.number().min(0).optional(),
    maxAmount: z.coerce.number().min(0).optional(),
    source: z.enum(['manual', 'statement', 'recurring']).optional(),
    includeExcluded: z.coerce.boolean().optional().default(false),
    sort: z
      .enum(['date_desc', 'date_asc', 'amount_desc', 'amount_asc'])
      .optional()
      .default('date_desc'),
  }),
};

export const transactionSummarySchema = {
  query: z.object({
    range: z.enum(['week', 'month', '3m', 'custom']).optional().default('month'),
    dateFrom: dateStringSchema,
    dateTo: dateStringSchema,
    type: z.enum(['expense', 'income']).optional(),
  }),
};

export const createTransactionSchema = {
  body: z.object({
    type: z.enum(['expense', 'income']).default('expense'),
    amount: z.coerce.number().positive('Amount must be greater than 0').max(999999999999),
    categoryId: z.string().uuid().nullable().optional(),
    categorySlug: z.string().trim().max(60).optional(),
    description: z.string().trim().max(240).optional().default(''),
    merchant: z.string().trim().max(160).optional(),
    note: z.string().trim().max(500).nullable().optional(),
    occurredOn: dateStringSchema,
    repeats: z.boolean().optional().default(false),
    repeatFrequency: z
      .enum(['weekly', 'biweekly', 'monthly', 'quarterly', 'yearly'])
      .optional()
      .default('monthly'),
  }),
};

export const updateTransactionSchema = {
  params: z.object({
    id: z.string().uuid('Invalid transaction id'),
  }),
  body: z
    .object({
      type: z.enum(['expense', 'income']).optional(),
      amount: z.coerce.number().positive('Amount must be greater than 0').max(999999999999).optional(),
      categoryId: z.string().uuid().nullable().optional(),
      categorySlug: z.string().trim().max(60).optional(),
      description: z.string().trim().max(240).optional(),
      merchant: z.string().trim().max(160).optional(),
      note: z.string().trim().max(500).nullable().optional(),
      occurredOn: dateStringSchema,
      excluded: z.boolean().optional(),
    })
    .refine((obj) => Object.keys(obj).length > 0, {
      message: 'At least one field is required',
    }),
};

export const deleteTransactionSchema = {
  params: z.object({
    id: z.string().uuid('Invalid transaction id'),
  }),
};
