/**
 * Operational application error formatted by the central error handler.
 */
export class AppError extends Error {
  /**
   * @param {Object} options
   * @param {number} options.statusCode
   * @param {string} options.code
   * @param {string} options.message
   * @param {unknown} [options.details]
   */
  constructor({ statusCode = 500, code = 'INTERNAL_ERROR', message, details = null }) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const Errors = {
  badRequest: (message, details = null, code = 'BAD_REQUEST') =>
    new AppError({ statusCode: 400, code, message, details }),
  unauthorized: (message = 'Authentication required', details = null) =>
    new AppError({ statusCode: 401, code: 'UNAUTHORIZED', message, details }),
  forbidden: (message = 'Access denied', details = null) =>
    new AppError({ statusCode: 403, code: 'FORBIDDEN', message, details }),
  notFound: (message = 'Resource not found', details = null) =>
    new AppError({ statusCode: 404, code: 'NOT_FOUND', message, details }),
  conflict: (message = 'Resource already exists', details = null) =>
    new AppError({ statusCode: 409, code: 'CONFLICT', message, details }),
};
