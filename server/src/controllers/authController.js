import { env } from '../config/env.js';
import * as authService from '../services/authService.js';
import { AppError } from '../utils/errors.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function resolveGoogleCallbackUrl(req) {
  if (env.GOOGLE_CALLBACK_URL) return env.GOOGLE_CALLBACK_URL;
  return `${req.protocol}://${req.get('host')}/api/v1/auth/google/callback`;
}

export const signup = asyncHandler(async (req, res) => {
  const data = await authService.signup(req.body);
  return res.status(201).json(data);
});

export const login = asyncHandler(async (req, res) => {
  const data = await authService.login(req.body);
  return res.status(200).json(data);
});

export const refresh = asyncHandler(async (req, res) => {
  const data = await authService.refreshSession(req.body);
  return res.status(200).json(data);
});

export const logout = asyncHandler(async (req, res) => {
  const data = await authService.logout(req.body || {});
  return res.status(200).json(data);
});

export const me = asyncHandler(async (req, res) => {
  const data = await authService.getMe(req.user.id);
  return res.status(200).json(data);
});

export const changePassword = asyncHandler(async (req, res) => {
  const data = await authService.changePassword(req.user.id, req.body);
  return res.status(200).json(data);
});

export const changeEmail = asyncHandler(async (req, res) => {
  const data = await authService.changeEmail(req.user.id, req.body);
  return res.status(200).json(data);
});

export const exportData = asyncHandler(async (req, res) => {
  const data = await authService.exportUserData(req.user.id);
  return res.status(200).json(data);
});

export const deleteAccount = asyncHandler(async (req, res) => {
  const data = await authService.deleteAccount(req.user.id, req.body);
  return res.status(200).json(data);
});

/**
 * Password reset request stub.
 * TODO: Integrate transactional email provider (Resend / Postmark / Supabase Auth resetPasswordForEmail)
 * to dispatch time-limited single-use reset tokens.
 */
export const forgotPassword = asyncHandler(async (_req, res) => {
  return res.status(200).json({
    sent: true,
    message: 'If an account matches that email, reset instructions are on the way.',
  });
});

export const googleConfig = asyncHandler(async (_req, res) => {
  const supabaseConfigured = authService.isSupabaseAuthConfigured();
  const directConfigured = authService.isGoogleOAuthConfigured();
  return res.status(200).json({
    configured: supabaseConfigured || directConfigured,
    mode: supabaseConfigured ? 'supabase' : directConfigured ? 'google_oauth' : 'none',
    supabaseUrl: supabaseConfigured ? env.SUPABASE_URL : null,
    webClientId: env.GOOGLE_CLIENT_ID || null,
  });
});

export const googleTokenLogin = asyncHandler(async (req, res) => {
  const data = req.body.supabaseAccessToken
    ? await authService.loginWithSupabaseToken(req.body)
    : await authService.loginWithGoogleIdToken(req.body);
  return res.status(200).json(data);
});

export const googleStart = asyncHandler(async (req, res) => {
  if (!authService.isGoogleOAuthConfigured()) {
    throw new AppError({
      statusCode: 501,
      code: 'GOOGLE_AUTH_NOT_CONFIGURED',
      message: 'Google OAuth is not configured on the server yet (add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env).',
    });
  }

  const appRedirect = String(req.query.redirect || 'nemo://auth/google');
  const callbackUrl = resolveGoogleCallbackUrl(req);
  const state = Buffer.from(JSON.stringify({ redirect: appRedirect })).toString('base64url');

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account',
    state,
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

export const googleCallback = asyncHandler(async (req, res) => {
  const code = String(req.query.code || '');
  const stateRaw = String(req.query.state || '');
  let appRedirect = 'nemo://auth/google';

  try {
    const parsedState = JSON.parse(Buffer.from(stateRaw, 'base64url').toString('utf8'));
    if (parsedState?.redirect) appRedirect = parsedState.redirect;
  } catch {
    // Keep default nemo://auth/google redirect
  }

  if (!code) {
    const sep = appRedirect.includes('?') ? '&' : '?';
    return res.redirect(`${appRedirect}${sep}error=missing_code`);
  }

  const callbackUrl = resolveGoogleCallbackUrl(req);
  const data = await authService.exchangeGoogleAuthCode({ code, callbackUrl });

  const sep = appRedirect.includes('?') ? '&' : '?';
  const queryParams = new URLSearchParams({
    accessToken: data.tokens.accessToken,
    refreshToken: data.tokens.refreshToken,
  });

  return res.redirect(`${appRedirect}${sep}${queryParams.toString()}`);
});
