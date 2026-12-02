export interface FieldError {
  field: string;
  message: string;
}

/**
 * Operational error carrying an HTTP status code and an optional
 * field-level error list. Anything thrown that is not an AppError is
 * treated as an unexpected failure and reported as a generic 500.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errors?: FieldError[];
  public readonly isOperational: boolean;

  constructor(statusCode: number, message: string, errors?: FieldError[]) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
