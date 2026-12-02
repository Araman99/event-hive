import { z } from 'zod';

/**
 * Accepts a number or a numeric string for `price` — the spec shows the
 * request as a number and the response as a string, so both forms are tolerated.
 */
const priceSchema = z
  .union([z.number(), z.string().trim()])
  .transform((value) => Number(value))
  .refine((value) => Number.isFinite(value), 'Must be a valid number')
  .refine((value) => value >= 0, 'Price must be greater than or equal to 0');

const dateSchema = z
  .union([z.string(), z.date()])
  .transform((value) => (value instanceof Date ? value : new Date(value)))
  .refine((value) => !Number.isNaN(value.getTime()), 'Must be a valid date');

export const createEventSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(200, 'Title must be at most 200 characters'),
    description: z.string().trim().min(1, 'Description is required'),
    category: z.string().trim().min(1, 'Category is required').max(100, 'Category must be at most 100 characters'),
    date: dateSchema,
    location: z.string().trim().min(1, 'Location is required').max(200, 'Location must be at most 200 characters'),
    total_seats: z.coerce.number().int('Total seats must be an integer').positive('Total seats must be greater than 0'),
    price: priceSchema,
  })
  // Strict: `organizer_id` is taken from the JWT, never from the body.
  .strict();

/**
 * Patch schema — every field optional, but at least one updatable field
 * must be present. Unknown keys are rejected so a client cannot smuggle
 * fields (e.g. `organizer_id`) that the service must not honour.
 */
export const updateEventSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(200, 'Title must be at most 200 characters').optional(),
    description: z.string().trim().min(1, 'Description is required').optional(),
    category: z.string().trim().min(1, 'Category is required').max(100, 'Category must be at most 100 characters').optional(),
    date: dateSchema.optional(),
    location: z.string().trim().min(1, 'Location is required').max(200, 'Location must be at most 200 characters').optional(),
    total_seats: z.coerce.number().int('Total seats must be an integer').positive('Total seats must be greater than 0').optional(),
    price: priceSchema.optional(),
  })
  .strict()
  .refine(
    (body) => Object.keys(body).length > 0,
    'At least one field must be provided'
  );

export const listEventsSchema = z.object({
  search: z.string().trim().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListEventsInput = z.infer<typeof listEventsSchema>;
