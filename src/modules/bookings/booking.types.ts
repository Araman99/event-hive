export type BookingStatus = 'confirmed' | 'cancelled';

/**
 * Booking as returned by POST /api/v1/bookings and
 * PATCH /api/v1/bookings/:id/cancel. `total_price` is a string ("3000.00").
 */
export interface Booking {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
  updated_at: Date;
}

/**
 * Booking as returned by GET /api/v1/bookings.
 * Note: no `event_id` / `attendee_id` at the booking level — the event is
 * nested instead and carries only id, title, date and location.
 */
export interface BookingWithEvent {
  id: number;
  event: {
    id: number;
    title: string;
    date: Date;
    location: string;
  };
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
}

/** Flat row shape produced by the bookings JOIN query. */
export interface BookingJoinRow {
  id: number;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
  event_join_id: number;
  event_join_title: string;
  event_join_date: Date;
  event_join_location: string;
}
