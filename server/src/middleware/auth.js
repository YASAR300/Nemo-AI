import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import { AppError } from '../utils/errors.js';

/**
 * Express middleware verifying Bearer access JWT and attaching req.user.
 * @param {import('express').Request} req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 */
export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(
        new AppError({
          statusCode: 401,
          code: 'UNAUTHORIZED',
          message: 'Missing or invalid Authorization header',
        })
      );
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(
        new AppError({
          statusCode: 401,
          code: 'UNAUTHORIZED',
          message: 'Access token is required',
        })
      );
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch (err) {
      if (err && err.name === 'TokenExpiredError') {
        return next(
          new AppError({
            statusCode: 401,
            code: 'TOKEN_EXPIRED',
            message: 'Access token has expired',
          })
        );
      }
      return next(
        new AppError({
          statusCode: 401,
          code: 'INVALID_TOKEN',
          message: 'Access token is invalid',
        })
      );
    }

    const userId = payload?.sub;
    if (!userId || payload?.type !== 'access') {
      return next(
        new AppError({
          statusCode: 401,
          code: 'INVALID_TOKEN',
          message: 'Invalid access token payload',
        })
      );
    }

    const result = await query(
      'SELECT id, email, full_name, is_active FROM users WHERE id = $1 LIMIT 1',
      [userId]
    );
    const user = result.rows[0];

    if (!user || !user.is_active) {
      return next(
        new AppError({
          statusCode: 401,
          code: 'UNAUTHORIZED',
          message: 'User account not found or inactive',
        })
      );
    }

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}
