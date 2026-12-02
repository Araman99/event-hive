import { Request, Response } from 'express';
import { httpStatus } from '../utils/httpStatus';

export const notFound = (_req: Request, res: Response): void => {
  res.status(httpStatus.NOT_FOUND).json({
    success: false,
    message: 'Route not found',
  });
};
