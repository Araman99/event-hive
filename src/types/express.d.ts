import { AuthUser } from '../modules/auth/auth.types';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /**
       * Populated by the `authenticate` middleware from the decoded JWT payload.
       * Optional because Express's Request type has no such property by default and
       * public routes never set it.
       */
      user?: AuthUser;
    }
  }
}

export {};
