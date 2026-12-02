import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { envVars } from '../config';

export const pool = new Pool({
  connectionString: envVars.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

/**
 * Run a parameterized query against the pool.
 * Every value must be passed as a bind parameter — never concatenated into `text`.
 */
export const query = <R extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<R>> => pool.query<R>(text, params as never[]);

/**
 * Run `fn` inside a transaction on a single pinned connection.
 * `pool.query` cannot be used for BEGIN/COMMIT because successive calls may be
 * handed different pooled connections.
 */
export const withTransaction = async <T>(fn: (client: PoolClient) => Promise<T>): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};
