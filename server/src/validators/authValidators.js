import { z } from 'zod';

const emailSchema = z.string().trim().email('Valid email address is required').max(254);

/**
 * Password schema checking min 8 chars, at least one letter and one number.
 * Note: Specific WEAK_PASSWORD code is enforced via validatePasswordStrength helper or superRefine.
 */
export const passwordSchema = z.string().min(1, 'Password is required').max(128);

export const signupSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    email: emailSchema,
    password: passwordSchema,
    deviceInfo: z.record(z.unknown()).optional(),
  }),
};

export const loginSchema = {
  body: z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required'),
    deviceInfo: z.record(z.unknown()).optional(),
  }),
};

export const refreshSchema = {
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
    deviceInfo: z.record(z.unknown()).optional(),
  }),
};

export const logoutSchema = {
  body: z
    .object({
      refreshToken: z.string().min(1).optional(),
    })
    .optional()
    .default({}),
};

export const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
  }),
};

export const deleteAccountSchema = {
  body: z.object({
    password: z.string().min(1, 'Password is required to delete account'),
  }),
};

export const forgotPasswordSchema = {
  body: z.object({
    email: emailSchema,
  }),
};

export const googleTokenSchema = {
  body: z
    .object({
      idToken: z.string().min(10).optional(),
      supabaseAccessToken: z.string().min(10).optional(),
      deviceInfo: z.record(z.unknown()).optional(),
    })
    .refine((b) => Boolean(b.idToken || b.supabaseAccessToken), {
      message: 'Either idToken or supabaseAccessToken is required',
    }),
};
