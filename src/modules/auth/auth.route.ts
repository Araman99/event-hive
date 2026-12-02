import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { login, signup } from './auth.controller';
import { loginSchema, signupSchema } from './auth.validation';

const authRouter = Router();

authRouter.post('/signup', validate({ body: signupSchema }), signup);
authRouter.post('/login', validate({ body: loginSchema }), login);

export { authRouter };
