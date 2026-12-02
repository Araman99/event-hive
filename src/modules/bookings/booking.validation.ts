import { z } from 'zod';

export const createBookingSchema = z
  .object({
    event_id: z.coerce.number().int('Event id must be an integer').positive('Event id must be a positive integer'),
    tickets_booked: z.coerce
      .number()
      .int('Tickets booked must be an integer')
      .positive('Must be at least 1'),
  })
  .strict();

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
