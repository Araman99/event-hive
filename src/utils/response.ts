import { Response } from 'express';
import { FieldError } from '../errors/AppError';

/** Standard success envelope: { success: true, message, data } */
export const sendSuccess = <T>(
  res: Response,
  statusCode: number,
  message: string,
  data: T
): void => {
  res.status(statusCode).json({ success: true, message, data });
};

/** Standard error envelope: { success: false, message, errors? } */
export const sendError = (
  res: Response,
  statusCode: number,
  message: string,
  errors?: FieldError[]
): void => {
  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && errors.length > 0 ? { errors } : {}),
  });
};
