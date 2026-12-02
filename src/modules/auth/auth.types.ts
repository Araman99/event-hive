export type UserRole = 'attendee' | 'organizer';

/** Decoded JWT payload attached to `req.user` by the auth middleware. */
export interface AuthUser {
  id: number;
  role: UserRole;
}

/** Public-safe user representation returned by the API. Never includes `password`. */
export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

/** Row shape returned by the users repository. */
export interface UserRow extends PublicUser {
  password: string;
}
