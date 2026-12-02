import { withTransaction } from '../../db/pool';
import { AppError } from '../../errors/AppError';
import { httpStatus } from '../../utils/httpStatus';
import {
  calculateTotalPrice,
  cancelBookingById,
  findBookingById,
  findBookingsByAttendee,
  findEventForBooking,
  insertBooking,
  releaseSeats,
  reserveSeats,
} from './booking.repository';
import { CreateBookingInput } from './booking.validation';
import { Booking, BookingWithEvent } from './booking.types';

/**
 * Books tickets for an event.
 * Check order: 404 (event missing) -> 403 (organizer booking own event)
 * -> 400 (event passed) -> 400 (insufficient seats).
 */
export const bookTickets = async (
  input: CreateBookingInput,
  attendeeId: number
): Promise<Booking> => {
  const event = await findEventForBooking(input.event_id);
  if (!event) {
    throw new AppError(httpStatus.NOT_FOUND, 'Event not found');
  }

  if (event.organizer_id === attendeeId) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'Organizers cannot book tickets for their own events'
    );
  }

  if (event.date.getTime() < Date.now()) {
    throw new AppError(httpStatus.BAD_REQUEST, 'This event has already taken place');
  }

  if (event.available_seats < input.tickets_booked) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'Insufficient available seats for this event'
    );
  }

  return withTransaction(async (client) => {
    // Compare-and-swap: rowCount 0 means another request took the seats first.
    const reserved = await reserveSeats(input.event_id, input.tickets_booked, client);
    if (!reserved) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        'Insufficient available seats for this event'
      );
    }

    const totalPrice = await calculateTotalPrice(
      reserved.price,
      input.tickets_booked,
      client
    );

    return insertBooking(
      input.event_id,
      attendeeId,
      input.tickets_booked,
      totalPrice,
      client
    );
  });
};

/**
 * Returns the caller's bookings, newest first, with the event nested.
 */
export const getUserBookings = async (attendeeId: number): Promise<BookingWithEvent[]> => {
  const rows = await findBookingsByAttendee(attendeeId);

  return rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_join_id,
      title: row.event_join_title,
      date: row.event_join_date,
      location: row.event_join_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

/**
 * Cancels a booking owned by the caller and returns the seats to the event.
 * Check order: 404 (missing) -> 403 (not owner) -> 409 (already cancelled)
 * -> 400 (event already passed).
 */
export const cancelBooking = async (id: number, userId: number): Promise<Booking> => {
  const booking = await findBookingById(id);
  if (!booking) {
    throw new AppError(httpStatus.NOT_FOUND, 'Booking not found');
  }

  if (booking.attendee_id !== userId) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'You do not have permission to cancel this booking'
    );
  }

  if (booking.status === 'cancelled') {
    throw new AppError(httpStatus.CONFLICT, 'Booking is already cancelled');
  }

  const event = await findEventForBooking(booking.event_id);
  if (event && event.date.getTime() < Date.now()) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'Cannot cancel a booking for an event that has already taken place'
    );
  }

  return withTransaction(async (client) => {
    const cancelled = await cancelBookingById(id, client);
    await releaseSeats(booking.event_id, booking.tickets_booked, client);
    return cancelled;
  });
};
