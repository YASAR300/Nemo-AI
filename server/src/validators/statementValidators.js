import { z } from 'zod';

const uuidParam = z.object({
  id: z.string().uuid('Valid statement UUID is required'),
});

const txParams = z.object({
  id: z.string().uuid('Valid statement UUID is required'),
  txId: z.string().uuid('Valid transaction UUID is required'),
});

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

export const statementIdSchema = {
  params: uuidParam,
};

export const retryPasswordSchema = {
  params: uuidParam,
  body: z.object({
    password: z.string().min(1, 'PDF password is required').max(128),
  }),
};

export const updateStagedTransactionSchema = {
  params: txParams,
  body: z
    .object({
      type: z.enum(['expense', 'income', 'transfer']).optional(),
      amount: z.coerce.number().positive().max(999999999999).optional(),
      categoryId: z.string().uuid().nullable().optional(),
      categorySlug: z.string().trim().min(1).max(60).optional(),
      description: z.string().trim().min(1).max(400).optional(),
      merchant: z.string().trim().max(120).optional(),
      occurredOn: dateSchema.optional(),
    })
    .refine((obj) => Object.keys(obj).length > 0, {
      message: 'At least one transaction field is required',
    }),
};

export const bulkUpdateStagedTransactionsSchema = {
  params: uuidParam,
  body: z.object({
    transactionIds: z.array(z.string().uuid()).min(1).max(500),
    categoryId: z.string().uuid().nullable().optional(),
    categorySlug: z.string().trim().min(1).max(60).optional(),
  }),
};

export const addStagedTransactionSchema = {
  params: uuidParam,
  body: z.object({
    type: z.enum(['expense', 'income']).default('expense'),
    amount: z.coerce.number().positive().max(999999999999),
    categoryId: z.string().uuid().nullable().optional(),
    categorySlug: z.string().trim().min(1).max(60).optional(),
    description: z.string().trim().min(1, 'Description is required').max(400),
    merchant: z.string().trim().max(120).optional(),
    occurredOn: dateSchema,
  }),
};

export const deleteStagedTransactionSchema = {
  params: txParams,
};

export const confirmStatementSchema = {
  params: uuidParam,
  body: z
    .object({
      conflictResolutions: z
        .array(
          z.object({
            id: z.string().min(1),
            choice: z.enum(['onboarding', 'statement']),
            sourceType: z.enum(['income', 'recurring', 'draft_expense']).optional(),
            targetId: z.string().uuid().nullable().optional(),
            categorySlug: z.string().optional(),
            statementValue: z.coerce.number().min(0).optional(),
          })
        )
        .default([]),
    })
    .default({}),
};
