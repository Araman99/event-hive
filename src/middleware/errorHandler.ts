import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { httpStatus } from '../utils/httpStatus';

interface PgError {
  code?: string;
  message?: string;
}

const isPgError = (err: unknown): err is PgError =>
  typeof err === 'object' && err !== null && 'code' in err;

/**
 * Centralized error handler.
 * Never leaks stack traces or raw SQL — unexpected errors are logged
 * server-side and reported as a generic 500.
 */
export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = httpStatus.INTERNAL_SERVER_ERROR;
  let message = 'Internal server error';
  let errors: { field: string; message: string }[] | undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (isPgError(err)) {
    if (err.code === '23505') {
      statusCode = httpStatus.CONFLICT;
      message = 'Resource already exists';
    } else if (err.code === '23514' || err.code === '23502' || err.code === '23503') {
      statusCode = httpStatus.BAD_REQUEST;
      message = 'Invalid data provided';
    }
  }

  if (statusCode >= httpStatus.INTERNAL_SERVER_ERROR) {
    console.error('[ERROR]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && errors.length > 0 ? { errors } : {}),
  });
};
