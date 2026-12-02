import { z } from 'zod';

export const signupSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be at most 100 characters'),
    email: z.email('Must be a valid email address'),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters')
      .max(255, 'Password must be at most 255 characters'),
    role: z.enum(['attendee', 'organizer']).default('attendee'),
  })
  // Reject unknown keys so a client cannot smuggle extra fields (e.g. `id`).
  .strict();

export const loginSchema = z
  .object({
    email: z.email('Must be a valid email address'),
    password: z.string().min(1, 'Password is required'),
  })
  .strict();

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
