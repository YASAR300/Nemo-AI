import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query, withTransaction } from '../db/pool.js';
import { AppError } from '../utils/errors.js';

const BCRYPT_COST = 12;
const REFRESH_TOKEN_TTL_DAYS = 30;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function assertPasswordStrength(password) {
  const value = String(password || '');
  const hasLetter = /[A-Za-z]/.test(value);
  const hasNumber = /\d/.test(value);
  if (value.length < 8 || !hasLetter || !hasNumber) {
    throw new AppError({
      statusCode: 400,
      code: 'WEAK_PASSWORD',
      message: 'Password must be at least 8 characters and contain at least one letter and one number',
    });
  }
}

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      type: 'access',
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN || '15m' }
  );
}

function generateRawRefreshToken() {
  return crypto.randomBytes(48).toString('hex');
}

function refreshExpiryDate() {
  return new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function formatUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.full_name,
    fullName: row.full_name,
    avatarUrl: row.avatar_url || null,
    authProvider: row.auth_provider || 'local',
    createdAt: row.created_at,
  };
}

export function formatProfile(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    ageRange: row.age_range,
    employmentStatus: row.employment_status,
    occupation: row.occupation,
    currency: row.currency,
    monthStartDay: row.month_start_day,
    onboardingStatus: row.onboarding_status,
    onboardingStep: row.onboarding_step,
    onboardingMode: row.onboarding_mode,
    challenges: row.challenges || [],
    goalsSelected: row.goals_selected || [],
    currentSavings: Number(row.current_savings ?? 0),
    draft: row.draft || {},
    analyticsOptIn: row.analytics_opt_in,
    aiMemoryOptIn: row.ai_memory_opt_in,
    hideBalancesOnHome: row.hide_balances_on_home,
    deleteStatementAfterParse: row.delete_statement_after_parse ?? true,
    avatarExpression: row.avatar_expression || 'happy',
    themePreference: row.theme_preference || 'light',
    hapticsEnabled: row.haptics_enabled ?? true,
    reduceMotion: row.reduce_motion ?? false,
    nemoVoiceEnabled: row.nemo_voice_enabled ?? true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function createRefreshTokenRow(dbClient, { userId, familyId, deviceInfo = {} }) {
  const rawToken = generateRawRefreshToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = refreshExpiryDate();

  const res = await dbClient.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, family_id, device_info, expires_at)
     VALUES ($1, $2, $3, $4::jsonb, $5)
     RETURNING id, family_id, expires_at`,
    [userId, tokenHash, familyId, JSON.stringify(deviceInfo || {}), expiresAt]
  );

  return {
    id: res.rows[0].id,
    familyId: res.rows[0].family_id,
    rawToken,
    expiresAt: res.rows[0].expires_at,
  };
}

/**
 * Register a new user, initialize profile, notification preferences, and current-month budget.
 */
export async function signup({ name, email, password, deviceInfo }) {
  const normalizedEmail = normalizeEmail(email);
  assertPasswordStrength(password);

  const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [
    normalizedEmail,
  ]);
  if (existing.rows.length > 0) {
    throw new AppError({
      statusCode: 409,
      code: 'EMAIL_TAKEN',
      message: 'An account with this email already exists',
    });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  return withTransaction(async (client) => {
    let userRes;
    try {
      userRes = await client.query(
        `INSERT INTO users (email, password_hash, full_name)
         VALUES ($1, $2, $3)
         RETURNING id, email, full_name, created_at`,
        [normalizedEmail, passwordHash, name.trim()]
      );
    } catch (err) {
      if (err && err.code === '23505') {
        throw new AppError({
          statusCode: 409,
          code: 'EMAIL_TAKEN',
          message: 'An account with this email already exists',
        });
      }
      throw err;
    }

    const userRow = userRes.rows[0];

    const profileRes = await client.query(
      `INSERT INTO profiles (user_id, currency, onboarding_status, onboarding_step)
       VALUES ($1, 'INR', 'not_started', 0)
       RETURNING *`,
      [userRow.id]
    );

    await client.query(
      `INSERT INTO notification_prefs (user_id)
       VALUES ($1)
       ON CONFLICT (user_id) DO NOTHING`,
      [userRow.id]
    );

    await client.query(
      `INSERT INTO budgets (user_id, month, total_amount)
       VALUES ($1, date_trunc('month', CURRENT_DATE)::date, 0)
       ON CONFLICT (user_id, month) DO NOTHING`,
      [userRow.id]
    );

    const familyId = crypto.randomUUID();
    const refresh = await createRefreshTokenRow(client, {
      userId: userRow.id,
      familyId,
      deviceInfo,
    });

    const accessToken = signAccessToken(userRow);

    return {
      user: formatUser(userRow),
      profile: formatProfile(profileRes.rows[0]),
      tokens: {
        accessToken,
        refreshToken: refresh.rawToken,
        expiresIn: env.JWT_ACCESS_EXPIRES_IN || '15m',
      },
    };
  });
}

/**
 * Authenticate an existing user by email and password.
 */
export async function login({ email, password, deviceInfo }) {
  const normalizedEmail = normalizeEmail(email);

  const userRes = await query(
    'SELECT id, email, password_hash, full_name, avatar_url, auth_provider, is_active, created_at FROM users WHERE LOWER(email) = $1 LIMIT 1',
    [normalizedEmail]
  );
  const userRow = userRes.rows[0];

  if (!userRow || !userRow.is_active) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });
  }

  if (!userRow.password_hash) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'This account uses Google Sign-In. Please continue with Google.',
    });
  }

  const valid = await bcrypt.compare(password, userRow.password_hash);
  if (!valid) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });
  }

  const profileRes = await query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [userRow.id]);
  const familyId = crypto.randomUUID();

  const refresh = await createRefreshTokenRow(
    { query },
    { userId: userRow.id, familyId, deviceInfo }
  );

  return {
    user: formatUser(userRow),
    profile: formatProfile(profileRes.rows[0]),
    tokens: {
      accessToken: signAccessToken(userRow),
      refreshToken: refresh.rawToken,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN || '15m',
    },
  };
}

/**
 * Rotate a refresh token and detect token replay/reuse across its family.
 */
export async function refreshSession({ refreshToken, deviceInfo }) {
  const tokenHash = hashToken(refreshToken);

  const lookupRes = await query(
    `SELECT rt.id, rt.user_id, rt.family_id, rt.replaced_by_id, rt.revoked_at, rt.expires_at,
            u.email, u.full_name, u.is_active, u.created_at
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     WHERE rt.token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );

  const row = lookupRes.rows[0];
  if (!row) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Refresh token is invalid',
    });
  }

  // Reuse detection: if an already-revoked or replaced token is replayed, revoke the entire family
  if (row.revoked_at !== null || row.replaced_by_id !== null) {
    await query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL',
      [row.family_id]
    );
    throw new AppError({
      statusCode: 401,
      code: 'TOKEN_REUSE_DETECTED',
      message: 'Session expired due to security reuse detection. Please log in again.',
    });
  }

  if (new Date(row.expires_at) <= new Date()) {
    await query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1', [row.id]);
    throw new AppError({
      statusCode: 401,
      code: 'TOKEN_EXPIRED',
      message: 'Refresh token has expired. Please log in again.',
    });
  }

  if (!row.is_active) {
    throw new AppError({
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'User account is inactive',
    });
  }

  const rotated = await withTransaction(async (client) => {
    const locked = await client.query(
      'SELECT id, revoked_at, replaced_by_id FROM refresh_tokens WHERE id = $1 FOR UPDATE',
      [row.id]
    );
    const current = locked.rows[0];
    if (!current || current.revoked_at !== null || current.replaced_by_id !== null) {
      return { conflict: true };
    }

    const nextRefresh = await createRefreshTokenRow(client, {
      userId: row.user_id,
      familyId: row.family_id,
      deviceInfo,
    });

    await client.query(
      'UPDATE refresh_tokens SET revoked_at = now(), replaced_by_id = $1 WHERE id = $2',
      [nextRefresh.id, row.id]
    );

    return { conflict: false, nextRefresh };
  });

  if (rotated.conflict) {
    await query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL',
      [row.family_id]
    );
    throw new AppError({
      statusCode: 401,
      code: 'TOKEN_REUSE_DETECTED',
      message: 'Session expired due to concurrent token reuse. Please log in again.',
    });
  }

  const profileRes = await query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [row.user_id]);
  const userObj = {
    id: row.user_id,
    email: row.email,
    full_name: row.full_name,
    created_at: row.created_at,
  };

  return {
    user: formatUser(userObj),
    profile: formatProfile(profileRes.rows[0]),
    tokens: {
      accessToken: signAccessToken(userObj),
      refreshToken: rotated.nextRefresh.rawToken,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN || '15m',
    },
  };
}

/**
 * Revoke the provided refresh token family on logout.
 */
export async function logout({ refreshToken }) {
  if (!refreshToken) return { revoked: false };

  const tokenHash = hashToken(refreshToken);
  const res = await query(
    'SELECT family_id FROM refresh_tokens WHERE token_hash = $1 LIMIT 1',
    [tokenHash]
  );

  if (res.rows[0]?.family_id) {
    await query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL',
      [res.rows[0].family_id]
    );
  }

  return { revoked: true };
}

/**
 * Fetch current authenticated user and profile.
 */
export async function getMe(userId) {
  const userRes = await query(
    'SELECT id, email, full_name, avatar_url, auth_provider, created_at FROM users WHERE id = $1 LIMIT 1',
    [userId]
  );
  if (!userRes.rows[0]) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'User not found' });
  }
  const profileRes = await query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [userId]);

  return {
    user: formatUser(userRes.rows[0]),
    profile: formatProfile(profileRes.rows[0]),
  };
}

/**
 * Find or create a user from verified Google profile claims and issue Nemo tokens.
 */
async function authenticateGoogleProfile({ sub, email, name, picture, deviceInfo }) {
  const normalizedEmail = normalizeEmail(email);

  return withTransaction(async (client) => {
    let userRes = await client.query(
      `SELECT id, email, full_name, avatar_url, auth_provider, google_sub, is_active, created_at
       FROM users
       WHERE google_sub = $1 OR LOWER(email) = $2
       LIMIT 1`,
      [sub, normalizedEmail]
    );

    let userRow = userRes.rows[0];

    if (userRow && !userRow.is_active) {
      throw new AppError({
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'User account is inactive',
      });
    }

    if (!userRow) {
      const inserted = await client.query(
        `INSERT INTO users (email, password_hash, full_name, auth_provider, google_sub, avatar_url, email_verified_at)
         VALUES ($1, NULL, $2, 'google', $3, $4, now())
         RETURNING id, email, full_name, avatar_url, auth_provider, created_at`,
        [normalizedEmail, (name || normalizedEmail.split('@')[0]).trim(), sub, picture || null]
      );
      userRow = inserted.rows[0];

      await client.query(
        `INSERT INTO profiles (user_id, currency, onboarding_status, onboarding_step)
         VALUES ($1, 'INR', 'not_started', 0)
         ON CONFLICT (user_id) DO NOTHING`,
        [userRow.id]
      );

      await client.query(
        'INSERT INTO notification_prefs (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING',
        [userRow.id]
      );

      await client.query(
        `INSERT INTO budgets (user_id, month, total_amount)
         VALUES ($1, date_trunc('month', CURRENT_DATE)::date, 0)
         ON CONFLICT (user_id, month) DO NOTHING`,
        [userRow.id]
      );
    } else if (!userRow.google_sub || (!userRow.avatar_url && picture)) {
      const updated = await client.query(
        `UPDATE users
         SET google_sub = COALESCE(google_sub, $1),
             avatar_url = COALESCE(avatar_url, $2),
             email_verified_at = COALESCE(email_verified_at, now()),
             updated_at = now()
         WHERE id = $3
         RETURNING id, email, full_name, avatar_url, auth_provider, created_at`,
        [sub, picture || null, userRow.id]
      );
      userRow = updated.rows[0];
    }

    const profileRes = await client.query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [
      userRow.id,
    ]);

    const familyId = crypto.randomUUID();
    const refresh = await createRefreshTokenRow(client, {
      userId: userRow.id,
      familyId,
      deviceInfo,
    });

    return {
      user: formatUser(userRow),
      profile: formatProfile(profileRes.rows[0]),
      tokens: {
        accessToken: signAccessToken(userRow),
        refreshToken: refresh.rawToken,
        expiresIn: env.JWT_ACCESS_EXPIRES_IN || '15m',
      },
    };
  });
}

export function isSupabaseAuthConfigured() {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY);
}

export function isGoogleOAuthConfigured() {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

/**
 * Verify a Supabase access token via Supabase Auth /user endpoint and sign in or create the user.
 */
export async function loginWithSupabaseToken({ supabaseAccessToken, deviceInfo }) {
  if (!isSupabaseAuthConfigured()) {
    throw new AppError({
      statusCode: 501,
      code: 'GOOGLE_AUTH_NOT_CONFIGURED',
      message: 'Supabase Auth is not configured on the server (missing SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY).',
    });
  }

  const baseUrl = env.SUPABASE_URL.replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${supabaseAccessToken}`,
    },
  });

  const user = await res.json().catch(() => null);
  if (!res.ok || !user?.id || !user?.email) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Invalid or expired Supabase session token',
    });
  }

  const meta = user.user_metadata || {};
  const googleIdentity = Array.isArray(user.identities)
    ? user.identities.find((i) => i.provider === 'google')
    : null;
  const sub = googleIdentity?.id || user.id;

  return authenticateGoogleProfile({
    sub,
    email: user.email,
    name: meta.full_name || meta.name || user.email.split('@')[0],
    picture: meta.avatar_url || meta.picture || null,
    deviceInfo: deviceInfo || { provider: 'supabase_google' },
  });
}

/**
 * Verify a Google ID token via Google tokeninfo and sign in or create the user.
 */
export async function loginWithGoogleIdToken({ idToken, deviceInfo }) {
  // 1. If Supabase Auth is configured, exchange native Google id_token via Supabase first
  if (isSupabaseAuthConfigured()) {
    const baseUrl = env.SUPABASE_URL.replace(/\/$/, '');
    const sbRes = await fetch(`${baseUrl}/auth/v1/token?grant_type=id_token`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        provider: 'google',
        id_token: idToken,
      }),
    });

    if (sbRes.ok) {
      const sbData = await sbRes.json().catch(() => null);
      const sbUser = sbData?.user;
      if (sbUser?.id && sbUser?.email) {
        const meta = sbUser.user_metadata || {};
        const googleIdentity = Array.isArray(sbUser.identities)
          ? sbUser.identities.find((i) => i.provider === 'google')
          : null;
        return authenticateGoogleProfile({
          sub: googleIdentity?.id || sbUser.id,
          email: sbUser.email,
          name: meta.full_name || meta.name || sbUser.email.split('@')[0],
          picture: meta.avatar_url || meta.picture || null,
          deviceInfo: deviceInfo || { provider: 'supabase_native_google' },
        });
      }
    }
  }

  // 2. Direct verification via Google tokeninfo
  const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`;
  const res = await fetch(verifyUrl);
  if (!res.ok) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Invalid Google ID token',
    });
  }

  const claims = await res.json();
  const validIssuer =
    claims.iss === 'accounts.google.com' || claims.iss === 'https://accounts.google.com';
  const emailVerified = claims.email_verified === true || claims.email_verified === 'true';

  if (!validIssuer || !emailVerified || !claims.email || !claims.sub) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Google token claims validation failed',
    });
  }

  if (env.GOOGLE_CLIENT_ID && claims.aud !== env.GOOGLE_CLIENT_ID) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Google token audience mismatch',
    });
  }

  return authenticateGoogleProfile({
    sub: claims.sub,
    email: claims.email,
    name: claims.name,
    picture: claims.picture,
    deviceInfo: deviceInfo || { provider: 'native_google' },
  });
}

/**
 * Exchange Google OAuth authorization code for user claims and issue Nemo tokens.
 */
export async function exchangeGoogleAuthCode({ code, callbackUrl }) {
  if (!isGoogleOAuthConfigured()) {
    throw new AppError({
      statusCode: 501,
      code: 'GOOGLE_AUTH_NOT_CONFIGURED',
      message: 'Google OAuth is not configured on the server (missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).',
    });
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: callbackUrl,
      grant_type: 'authorization_code',
    }),
  });

  const tokenJson = await tokenRes.json().catch(() => null);
  if (!tokenRes.ok || !tokenJson?.access_token) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Failed to exchange Google authorization code',
    });
  }

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  const profile = await userInfoRes.json().catch(() => null);

  if (!userInfoRes.ok || !profile?.sub || !profile?.email) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Could not read Google account profile',
    });
  }

  return authenticateGoogleProfile({
    sub: profile.sub,
    email: profile.email,
    name: profile.name,
    picture: profile.picture,
    deviceInfo: { provider: 'google_web_oauth' },
  });
}

/**
 * Change password and revoke all existing refresh tokens for the user.
 */
export async function changePassword(userId, { currentPassword, newPassword }) {
  assertPasswordStrength(newPassword);

  const userRes = await query('SELECT id, password_hash FROM users WHERE id = $1 LIMIT 1', [
    userId,
  ]);
  const userRow = userRes.rows[0];
  if (!userRow) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'User not found' });
  }
  if (!userRow.password_hash) {
    throw new AppError({
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Google-linked accounts do not use a local password',
    });
  }

  const valid = await bcrypt.compare(currentPassword, userRow.password_hash);
  if (!valid) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Current password is incorrect',
    });
  }

  const nextHash = await bcrypt.hash(newPassword, BCRYPT_COST);

  await withTransaction(async (client) => {
    await client.query(
      'UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2',
      [nextHash, userId]
    );
    await client.query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
      [userId]
    );
  });

  return { updated: true };
}

/**
 * Change user email with uniqueness check and password confirmation (for local accounts).
 */
export async function changeEmail(userId, { newEmail, password }) {
  const normalized = normalizeEmail(newEmail);
  const userRes = await query('SELECT id, email, password_hash FROM users WHERE id = $1 LIMIT 1', [
    userId,
  ]);
  const userRow = userRes.rows[0];
  if (!userRow) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'User not found' });
  }

  if (userRow.email.toLowerCase() === normalized) {
    return { user: formatUser({ ...userRow, email: normalized }), updated: false };
  }

  if (userRow.password_hash) {
    if (!password) {
      throw new AppError({
        statusCode: 400,
        code: 'PASSWORD_REQUIRED',
        message: 'Current password is required to change your email',
      });
    }
    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid) {
      throw new AppError({
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Current password is incorrect',
      });
    }
  }

  const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2 LIMIT 1', [
    normalized,
    userId,
  ]);
  if (existing.rows[0]) {
    throw new AppError({
      statusCode: 409,
      code: 'EMAIL_TAKEN',
      message: 'Another account already uses that email address',
    });
  }

  const upd = await query(
    'UPDATE users SET email = $1, updated_at = now() WHERE id = $2 RETURNING id, email, full_name, avatar_url, auth_provider, created_at',
    [normalized, userId]
  );
  return { user: formatUser(upd.rows[0]), updated: true };
}

/**
 * Export complete user financial data in structured JSON and spreadsheet-ready CSV formats.
 */
export async function exportUserData(userId) {
  const [userRes, profileRes, incomeRes, recRes, debtsRes, txRes, budgetsRes, goalsRes, memoriesRes] =
    await Promise.all([
      query(
        'SELECT id, email, full_name, auth_provider, created_at FROM users WHERE id = $1 LIMIT 1',
        [userId]
      ),
      query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [userId]),
      query('SELECT * FROM income_sources WHERE user_id = $1 ORDER BY created_at ASC', [userId]),
      query('SELECT * FROM recurring_items WHERE user_id = $1 ORDER BY created_at ASC', [userId]),
      query('SELECT * FROM debts WHERE user_id = $1 ORDER BY created_at ASC', [userId]),
      query(
        `SELECT t.*, c.name AS category_name, c.slug AS category_slug
         FROM transactions t
         LEFT JOIN categories c ON c.id = t.category_id
         WHERE t.user_id = $1
         ORDER BY t.occurred_on DESC, t.created_at DESC`,
        [userId]
      ),
      query('SELECT * FROM budgets WHERE user_id = $1 ORDER BY month DESC', [userId]),
      query('SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
      query(
        'SELECT id, category, content, created_at FROM user_memories WHERE user_id = $1 AND is_active = true',
        [userId]
      ),
    ]);

  const jsonPayload = {
    exportedAt: new Date().toISOString(),
    app: 'Nemo AI',
    user: formatUser(userRes.rows[0]),
    profile: formatProfile(profileRes.rows[0]),
    incomeSources: incomeRes.rows,
    recurringItems: recRes.rows,
    debts: debtsRes.rows,
    budgets: budgetsRes.rows,
    goals: goalsRes.rows,
    memories: memoriesRes.rows,
    transactions: txRes.rows,
  };

  const escapeCsv = (val) => {
    const s = String(val ?? '');
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const csvLines = [
    ['Date', 'Type', 'Amount', 'Category', 'Merchant', 'Description', 'Source', 'Note'].join(','),
    ...txRes.rows.map((t) =>
      [
        escapeCsv(t.occurred_on ? String(t.occurred_on).slice(0, 10) : ''),
        escapeCsv(t.type),
        escapeCsv(t.amount),
        escapeCsv(t.category_name || 'Uncategorised'),
        escapeCsv(t.merchant || ''),
        escapeCsv(t.description || ''),
        escapeCsv(t.source || 'manual'),
        escapeCsv(t.note || ''),
      ].join(',')
    ),
  ];

  return {
    exportedAt: jsonPayload.exportedAt,
    transactionCount: txRes.rows.length,
    json: jsonPayload,
    csv: csvLines.join('\n'),
  };
}

/**
 * Permanently delete user account after password (or explicit DELETE confirmation for OAuth accounts).
 */
export async function deleteAccount(userId, { password, confirmation }) {
  const userRes = await query('SELECT id, password_hash FROM users WHERE id = $1 LIMIT 1', [
    userId,
  ]);
  const userRow = userRes.rows[0];
  if (!userRow) {
    throw new AppError({ statusCode: 404, code: 'NOT_FOUND', message: 'User not found' });
  }

  if (userRow.password_hash) {
    if (!password) {
      throw new AppError({
        statusCode: 400,
        code: 'PASSWORD_REQUIRED',
        message: 'Password is required to delete account',
      });
    }
    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid) {
      throw new AppError({
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Incorrect password',
      });
    }
  } else if (String(confirmation || '').trim().toUpperCase() !== 'DELETE') {
    throw new AppError({
      statusCode: 400,
      code: 'CONFIRMATION_REQUIRED',
      message: 'Please type DELETE to confirm permanent account removal',
    });
  }

  await query('DELETE FROM users WHERE id = $1', [userId]);
  return { deleted: true };
}
