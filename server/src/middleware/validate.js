import { AppError } from '../utils/errors.js';

/**
 * Validate request body, query, and params against Zod schemas.
 * @param {Object} schemas
 * @param {import('zod').ZodTypeAny} [schemas.body]
 * @param {import('zod').ZodTypeAny} [schemas.query]
 * @param {import('zod').ZodTypeAny} [schemas.params]
 * @returns {import('express').RequestHandler}
 */
export function validate(schemas) {
  return function validateMiddleware(req, _res, next) {
    const details = {};

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        details.params = result.error.flatten().fieldErrors;
      } else {
        req.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        details.query = result.error.flatten().fieldErrors;
      } else {
        req.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        details.body = result.error.flatten().fieldErrors;
      } else {
        req.body = result.data;
      }
    }

    if (Object.keys(details).length > 0) {
      return next(
        new AppError({
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details,
        })
      );
    }

    return next();
  };
}
