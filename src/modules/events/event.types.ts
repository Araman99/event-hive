/** Event as returned by the API. `price` is a string ("1500.00") because
 * PostgreSQL `numeric` is returned as a string by the `pg` driver. */
export interface Event {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

/** Event plus the nested organizer object returned by GET /events/:id */
export interface EventWithOrganizer extends Event {
  organizer: {
    id: number;
    name: string;
    email: string;
  };
}

/** Flat row shape produced by the event JOIN query. */
export interface EventJoinRow extends Event {
  organizer_join_id: number;
  organizer_join_name: string;
  organizer_join_email: string;
}
