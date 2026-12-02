import { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { httpStatus } from '../../utils/httpStatus';
import { bookTickets, cancelBooking, getUserBookings } from './booking.service';
import { CreateBookingInput } from './booking.validation';

/**
 * POST /api/v1/bookings
 * Protected. Attendees and organizers may book (but not their own events).
 */
export const create = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const booking = await bookTickets(req.body as CreateBookingInput, req.user!.id);

    sendSuccess(res, httpStatus.CREATED, 'Tickets booked successfully', booking);
  }
);

/**
 * GET /api/v1/bookings
 * Protected. Returns only the caller's bookings, newest first.
 */
export const list = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const bookings = await getUserBookings(req.user!.id);

    sendSuccess(res, httpStatus.OK, 'Bookings retrieved successfully', bookings);
  }
);

/**
 * PATCH /api/v1/bookings/:id/cancel
 * Protected. Only the owner of the booking may cancel it.
 */
export const cancel = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const id = Number(req.params.id);
    const booking = await cancelBooking(id, req.user!.id);

    sendSuccess(res, httpStatus.OK, 'Booking cancelled successfully', booking);
  }
);
