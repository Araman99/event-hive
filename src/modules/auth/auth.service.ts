import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { envVars, jwtExpiresIn } from '../../config';
import { query } from '../../db/pool';
import { AppError } from '../../errors/AppError';
import { httpStatus } from '../../utils/httpStatus';
import { LoginInput, SignupInput } from './auth.validation';
import { AuthUser, PublicUser, UserRole } from './auth.types';

const SALT_ROUNDS = 10;

/** Columns that may be returned to a client — `password` is deliberately absent. */
const PUBLIC_USER_COLUMNS = 'id, name, email, role, created_at, updated_at';

interface UserRow {
  id: number;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

const toPublicUser = (row: UserRow): PublicUser => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const registerUser = async (input: SignupInput): Promise<PublicUser> => {
  const existing = await query<{ id: number }>('SELECT id FROM users WHERE email = $1', [input.email]);
  if (existing.rowCount && existing.rowCount > 0) {
    throw new AppError(httpStatus.CONFLICT, 'Email is already registered');
  }

  const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

  const result = await query<UserRow>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, password, role, created_at, updated_at`,
    [input.name, input.email, hashedPassword, input.role]
  );

  return toPublicUser(result.rows[0]);
};

export const loginUser = async (
  input: LoginInput
): Promise<{ token: string; user: PublicUser }> => {
  const result = await query<UserRow>(
    `SELECT id, name, email, password, role, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [input.email]
  );

  // Identical message for both failure modes so the response never reveals
  // whether an email address is registered.
  const invalidCredentials = new AppError(
    httpStatus.UNAUTHORIZED,
    'Invalid email or password'
  );

  const row = result.rows[0];
  if (!row) {
    // Compare against a dummy hash to keep the response time comparable.
    await bcrypt.compare(input.password, '$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin');
    throw invalidCredentials;
  }

  const passwordMatches = await bcrypt.compare(input.password, row.password);
  if (!passwordMatches) {
    throw invalidCredentials;
  }

  const payload: AuthUser = { id: row.id, role: row.role };
  const token = jwt.sign(payload, envVars.JWT_SECRET, {
    expiresIn: jwtExpiresIn,
  });

  return {
    token,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      created_at: row.created_at,
      updated_at: row.updated_at,
    },
  };
};

export { PUBLIC_USER_COLUMNS };
