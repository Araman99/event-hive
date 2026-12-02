import { PoolClient } from 'pg';
import { pool } from './pool';

/**
 * Schema bootstrap.
 *
 * The schema is applied automatically on server start, so there is no need to
 * run `schema.sql` by hand. Every statement is idempotent (`IF NOT EXISTS` /
 * `OR REPLACE`), which makes it safe to run on every boot.
 *
 * `schema.sql` is kept in the repo as a reference copy of this schema.
 */
const SCHEMA_STATEMENTS: string[] = [
  // -------------------------------------------------------------- users
  `CREATE TABLE IF NOT EXISTS users (
     id          SERIAL PRIMARY KEY,
     name        VARCHAR(100)   NOT NULL,
     email       VARCHAR(255)   NOT NULL UNIQUE,
     password    VARCHAR(255)   NOT NULL,          -- bcrypt hash, NEVER returned in any response
     role        VARCHAR(20)    NOT NULL DEFAULT 'attendee'
                           CHECK (role IN ('attendee', 'organizer')),
     created_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
     updated_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW()
   )`,

  // ------------------------------------------------------------- events
  `CREATE TABLE IF NOT EXISTS events (
     id              SERIAL PRIMARY KEY,
     title           VARCHAR(200) NOT NULL,
     description     TEXT         NOT NULL,
     category        VARCHAR(100) NOT NULL,
     date            TIMESTAMPTZ  NOT NULL,
     location        VARCHAR(200) NOT NULL,
     total_seats     INTEGER      NOT NULL CHECK (total_seats > 0),
     available_seats INTEGER      NOT NULL CHECK (available_seats >= 0 AND available_seats <= total_seats),
     price           NUMERIC(10,2) NOT NULL CHECK (price >= 0),   -- returned as string "1500.00"
     organizer_id    INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
     updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
   )`,

  // ----------------------------------------------------------- bookings
  `CREATE TABLE IF NOT EXISTS bookings (
     id             SERIAL PRIMARY KEY,
     event_id       INTEGER       NOT NULL REFERENCES events(id) ON DELETE CASCADE,
     attendee_id    INTEGER       NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
     tickets_booked INTEGER       NOT NULL CHECK (tickets_booked > 0),
     total_price    NUMERIC(10,2) NOT NULL,
     status         VARCHAR(20)   NOT NULL DEFAULT 'confirmed'
                           CHECK (status IN ('confirmed', 'cancelled')),
     created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
     updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
   )`,

  // --------------------------------------------------- updated_at trigger
  `CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
     BEGIN
       NEW.updated_at = NOW();
       RETURN NEW;
     END;
   $$ LANGUAGE plpgsql`,

  `DROP TRIGGER IF EXISTS users_set_updated_at ON users`,
  `CREATE TRIGGER users_set_updated_at BEFORE UPDATE ON users
     FOR EACH ROW EXECUTE FUNCTION set_updated_at()`,

  `DROP TRIGGER IF EXISTS events_set_updated_at ON events`,
  `CREATE TRIGGER events_set_updated_at BEFORE UPDATE ON events
     FOR EACH ROW EXECUTE FUNCTION set_updated_at()`,

  `DROP TRIGGER IF EXISTS bookings_set_updated_at ON bookings`,
  `CREATE TRIGGER bookings_set_updated_at BEFORE UPDATE ON bookings
     FOR EACH ROW EXECUTE FUNCTION set_updated_at()`,

  // ------------------------------------------------------------ indexes
  `CREATE INDEX IF NOT EXISTS idx_users_email          ON users (email)`,
  `CREATE INDEX IF NOT EXISTS idx_events_organizer     ON events (organizer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_events_created_at    ON events (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_events_category      ON events (category)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_event       ON bookings (event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_attendee    ON bookings (attendee_id)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_event_status ON bookings (event_id, status)`,
];

/**
 * Applies the schema to the database.
 *
 * The whole bootstrap runs inside a single transaction so a failure part-way
 * through cannot leave the database half-migrated.
 */
export const migrate = async (): Promise<void> => {
  const client: PoolClient = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const statement of SCHEMA_STATEMENTS) {
      await client.query(statement);
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};
