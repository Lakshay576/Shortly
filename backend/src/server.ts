import { config } from './config/env'; // validates required env vars fail-fast on boot
import app from './app';
import { pool } from './config/db';
import { redis } from './config/redis';
import { logger } from './utils/logger';

const server = app.listen(config.port, () => {
  logger.info(`Server listening on port ${config.port} [${config.env}]`);
});

async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received — shutting down gracefully`);
  server.close(async () => {
    try {
      await pool.end();
      redis.disconnect();
      logger.info('Cleanup complete. Exiting.');
      process.exit(0);
    } catch (err) {
      logger.error('Error during shutdown', { error: (err as Error).message });
      process.exit(1);
    }
  });

  // Force-exit if graceful shutdown hangs
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason: unknown) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  logger.error('Unhandled promise rejection', { reason: message });
});