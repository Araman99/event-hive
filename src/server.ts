import app from './app';
import { pool } from './db/pool';
import { migrate } from './db/migrate';
import { envVars } from './config';

/**
 * Boots the API.
 *
 * Order matters: the database is reached first, the schema is applied, and
 * only then does the HTTP server start listening. That way the API never
 * serves traffic against a database that has not been migrated yet.
 */
const startServer = async (): Promise<void> => {
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    console.log('Successfully connected to Database');

    await migrate();
    console.log('Database schema is up to date');

    const server = app.listen(envVars.PORT, () => {
      console.log(`Server is running on http://localhost:${envVars.PORT}`);
    });

    const shutdown = (signal: string): void => {
      console.log(`${signal} received, shutting down`);
      server.close(() => {
        pool.end().finally(() => process.exit(0));
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Error starting server:', error);
    await pool.end().catch(() => undefined);
    process.exit(1);
  }
};

void startServer();
