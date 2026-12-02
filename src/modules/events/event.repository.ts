import { PoolClient } from 'pg';
import { query } from '../../db/pool';
import { Event, EventJoinRow } from './event.types';

const EVENT_COLUMNS = `
  id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id,
  created_at, updated_at
`;

/**
 * Only these columns may be updated. The allow-list guarantees that no
 * user-supplied value ever reaches the SQL text — only the bound values do.
 */
export const UPDATABLE_FIELDS = {
  title: 'string',
  description: 'string',
  category: 'string',
  date: 'string',
  location: 'string',
  total_seats: 'number',
  price: 'number',
} as const;

export type UpdatableField = keyof typeof UPDATABLE_FIELDS;

export const findEventById = async (id: number): Promise<Event | null> => {
  const result = await query<Event>(
    `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
};

export const findEventWithOrganizer = async (id: number): Promise<EventJoinRow | null> => {
  const result = await query<EventJoinRow>(
    `SELECT
       e.id, e.title, e.description, e.category, e.date, e.location,
       e.total_seats, e.available_seats, e.price, e.organizer_id,
       e.created_at, e.updated_at,
       u.id   AS organizer_join_id,
       u.name AS organizer_join_name,
       u.email AS organizer_join_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
};

export const findAllEvents = async (search?: string): Promise<Event[]> => {
  if (search && search.length > 0) {
    // The `%` wildcards live in the bound parameter value, never in the SQL text.
    const result = await query<Event>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [`%${search}%`]
    );
    return result.rows;
  }

  const result = await query<Event>(
    `SELECT ${EVENT_COLUMNS}
     FROM events
     ORDER BY created_at DESC, id DESC`
  );
  return result.rows;
};

export const insertEvent = async (
  input: {
    title: string;
    description: string;
    category: string;
    date: Date;
    location: string;
    total_seats: number;
    price: number;
  },
  organizerId: number
): Promise<Event> => {
  const result = await query<Event>(
    `INSERT INTO events (
       title, description, category, date, location,
       total_seats, available_seats, price, organizer_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${EVENT_COLUMNS}`,
    [
      input.title,
      input.description,
      input.category,
      input.date,
      input.location,
      input.total_seats,
      input.price,
      organizerId,
    ]
  );
  return result.rows[0];
};

export interface DynamicUpdate {
  setClause: string;
  values: unknown[];
}

/**
 * Builds a parameterized SET clause from the allow-listed fields present in
 * the request body. Column names come from `UPDATABLE_FIELDS` only.
 */
export const buildDynamicUpdate = (
  body: Record<string, unknown>,
  extraAssignments: { column: string; value: unknown }[] = []
): DynamicUpdate => {
  const setParts: string[] = [];
  const values: unknown[] = [];

  for (const [column, type] of Object.entries(UPDATABLE_FIELDS)) {
    if (body[column] === undefined) continue;

    const raw = body[column];
    values.push(type === 'number' ? Number(raw) : raw);
    setParts.push(`${column} = $${values.length}`);
  }

  for (const assignment of extraAssignments) {
    values.push(assignment.value);
    setParts.push(`${assignment.column} = $${values.length}`);
  }

  return { setClause: setParts.join(', '), values };
};

export const updateEventById = async (
  id: number,
  update: DynamicUpdate,
  client?: PoolClient
): Promise<Event> => {
  const text = `
    UPDATE events
    SET ${update.setClause}
    WHERE id = $${update.values.length + 1}
    RETURNING ${EVENT_COLUMNS}
  `;
  const params = [...update.values, id];

  const result = client
    ? await client.query<Event>(text, params as never[])
    : await query<Event>(text, params);

  return result.rows[0];
};

/** Sum of tickets reserved by confirmed bookings for an event. */
export const countSoldTickets = async (
  eventId: number,
  client?: PoolClient
): Promise<number> => {
  const text = `
    SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
    FROM bookings
    WHERE event_id = $1 AND status = 'confirmed'
  `;

  const result = client
    ? await client.query<{ sold: number }>(text, [eventId])
    : await query<{ sold: number }>(text, [eventId]);

  return result.rows[0]?.sold ?? 0;
};

export const countConfirmedBookings = async (
  eventId: number,
  client?: PoolClient
): Promise<number> => {
  const text = `
    SELECT COUNT(*)::int AS count
    FROM bookings
    WHERE event_id = $1 AND status = 'confirmed'
  `;

  const result = client
    ? await client.query<{ count: number }>(text, [eventId])
    : await query<{ count: number }>(text, [eventId]);

  return result.rows[0]?.count ?? 0;
};

export const deleteEventById = async (id: number, client?: PoolClient): Promise<void> => {
  const text = 'DELETE FROM events WHERE id = $1';

  if (client) {
    await client.query(text, [id]);
    return;
  }
  await query(text, [id]);
};
