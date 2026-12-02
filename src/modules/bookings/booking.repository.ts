import { PoolClient } from 'pg';
import { query } from '../../db/pool';
import { Booking, BookingJoinRow } from './booking.types';

const BOOKING_COLUMNS = `
  id, event_id, attendee_id, tickets_booked,
  total_price, status, created_at, updated_at
`;

export interface EventRow {
  id: number;
  organizer_id: number;
  available_seats: number;
  price: string;
  date: Date;
}

export const findEventForBooking = async (
  eventId: number,
  client?: PoolClient
): Promise<EventRow | null> => {
  const text = `
    SELECT id, organizer_id, available_seats, price, date
    FROM events
    WHERE id = $1
  `;

  const result = client
    ? await client.query<EventRow>(text, [eventId])
    : await query<EventRow>(text, [eventId]);

  return result.rows[0] ?? null;
};

/**
 * Atomically reserves seats. The `available_seats >= $2` guard is a
 * compare-and-swap that prevents overselling under concurrent requests.
 */
export const reserveSeats = async (
  eventId: number,
  ticketsBooked: number,
  client: PoolClient
): Promise<{ price: string; available_seats: number } | null> => {
  const result = await client.query<{ price: string; available_seats: number }>(
    `UPDATE events
     SET available_seats = available_seats - $2
     WHERE id = $1
       AND available_seats >= $2
     RETURNING price, available_seats`,
    [eventId, ticketsBooked]
  );

  return result.rows[0] ?? null;
};

/** Computes total price in SQL so numeric scaling stays exact. */
export const calculateTotalPrice = async (
  price: string,
  ticketsBooked: number,
  client: PoolClient
): Promise<string> => {
  const result = await client.query<{ total_price: string }>(
    'SELECT ($1::numeric * $2::numeric)::numeric(10,2) AS total_price',
    [price, ticketsBooked]
  );
  return result.rows[0].total_price;
};

export const insertBooking = async (
  eventId: number,
  attendeeId: number,
  ticketsBooked: number,
  totalPrice: string,
  client: PoolClient
): Promise<Booking> => {
  const result = await client.query<Booking>(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     VALUES ($1, $2, $3, $4, 'confirmed')
     RETURNING ${BOOKING_COLUMNS}`,
    [eventId, attendeeId, ticketsBooked, totalPrice]
  );
  return result.rows[0];
};

export const findBookingsByAttendee = async (attendeeId: number): Promise<BookingJoinRow[]> => {
  const result = await query<BookingJoinRow>(
    `SELECT
       b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
       e.id       AS event_join_id,
       e.title    AS event_join_title,
       e.date     AS event_join_date,
       e.location AS event_join_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId]
  );
  return result.rows;
};

export const findBookingById = async (
  id: number,
  client?: PoolClient
): Promise<Booking | null> => {
  const text = `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1`;

  const result = client
    ? await client.query<Booking>(text, [id])
    : await query<Booking>(text, [id]);

  return result.rows[0] ?? null;
};

export const cancelBookingById = async (id: number, client: PoolClient): Promise<Booking> => {
  const result = await client.query<Booking>(
    `UPDATE bookings
     SET status = 'cancelled'
     WHERE id = $1
     RETURNING ${BOOKING_COLUMNS}`,
    [id]
  );
  return result.rows[0];
};

/** Returns the reserved seats to the event. */
export const releaseSeats = async (
  eventId: number,
  ticketsBooked: number,
  client: PoolClient
): Promise<void> => {
  await client.query(
    'UPDATE events SET available_seats = available_seats + $2 WHERE id = $1',
    [eventId, ticketsBooked]
  );
};
