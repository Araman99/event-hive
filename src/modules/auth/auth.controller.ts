import { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { httpStatus } from '../../utils/httpStatus';
import { loginUser, registerUser } from './auth.service';
import { LoginInput, SignupInput } from './auth.validation';

/**
 * POST /api/v1/auth/signup
 * Public. Registers a new attendee (default) or organizer.
 */
export const signup = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const user = await registerUser(req.body as SignupInput);

    sendSuccess(res, httpStatus.CREATED, 'User registered successfully', user);
  }
);

/**
 * POST /api/v1/auth/login
 * Public. Returns a JWT and the public user profile.
 */
export const login = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const result = await loginUser(req.body as LoginInput);

    sendSuccess(res, httpStatus.OK, 'Login successful', {
      token: result.token,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role,
      },
    });
  }
);
