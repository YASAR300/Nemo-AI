import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { pool } from './db/pool.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Nemo API server listening');
});

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down Nemo API server');
  server.close(async () => {
    try {
      await pool.end();
      logger.info('PostgreSQL pool closed');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error closing PostgreSQL pool');
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
