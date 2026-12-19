import { z } from 'zod';

const monthStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM month format');

export const getBudgetSchema = {
  query: z.object({
    month: monthStringSchema.optional(),
  }),
};

export const upsertBudgetSchema = {
  params: z.object({
    month: monthStringSchema,
  }),
  body: z.object({
    totalAmount: z.coerce.number().min(0).max(999999999999).optional(),
    categories: z
      .array(
        z.object({
          categoryId: z.string().uuid().optional(),
          categorySlug: z.string().trim().max(60).optional(),
          allocatedAmount: z.coerce.number().min(0).max(999999999999),
        })
      )
      .optional(),
  }),
};

export const suggestBudgetSchema = {
  query: z.object({
    month: monthStringSchema.optional(),
  }),
};
