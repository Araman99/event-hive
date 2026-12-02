import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { envVars } from '../config';
import { AppError } from '../errors/AppError';
import { httpStatus } from '../utils/httpStatus';
import { UserRole } from '../modules/auth/auth.types';

/**
 * Extracts the token from the Authorization header.
 * Both `Authorization: Bearer <token>` and `Authorization: <token>` are accepted.
 */
const extractToken = (header?: string): string | null => {
  if (!header) return null;

  const trimmed = header.trim();
  if (trimmed.length === 0) return null;

  if (/^bearer\s+/i.test(trimmed)) {
    const token = trimmed.replace(/^bearer\s+/i, '').trim();
    return token.length > 0 ? token : null;
  }

  return trimmed;
};

/**
 * Verifies the JWT and attaches the decoded payload to `req.user`.
 * Missing, malformed, expired or invalid tokens all yield 401.
 */
export const authenticate = (req: Request, _res: Response, next: NextFunction): void => {
  const token = extractToken(req.headers.authorization);

  if (!token) {
    next(new AppError(httpStatus.UNAUTHORIZED, 'Authentication token is required'));
    return;
  }

  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, envVars.JWT_SECRET) as JwtPayload;
  } catch {
    next(new AppError(httpStatus.UNAUTHORIZED, 'Invalid or expired token'));
    return;
  }

  if (
    decoded === null ||
    typeof decoded !== 'object' ||
    decoded.id === undefined ||
    decoded.role === undefined
  ) {
    next(new AppError(httpStatus.UNAUTHORIZED, 'Invalid or expired token'));
    return;
  }

  req.user = { id: Number(decoded.id), role: decoded.role as UserRole };
  next();
};

/**
 * Restricts a route to the given roles.
 * Only ever produces 403 for a *valid* token with the wrong role.
 */
export const authorize =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(httpStatus.UNAUTHORIZED, 'Authentication token is required'));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          httpStatus.FORBIDDEN,
          'You do not have permission to perform this action'
        )
      );
      return;
    }

    next();
  };
