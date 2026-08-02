import Redis from 'ioredis';
import { config } from './env';
import { logger } from '../utils/logger';

export const redis = new Redis(config.redis.url, {
  maxRetriesPerRequest: 3,
  retryStrategy(times: number) {
    return Math.min(times * 200, 2000);
  },
});

redis.on('connect', () => logger.info('Redis connected'));
redis.on('error', (err: Error) => logger.error('Redis error', { error: err.message }));

export const queueRedis = new Redis(config.redis.url, {
  maxRetriesPerRequest: null,
});

queueRedis.on('error', (err: Error) => logger.error('Queue Redis error', { error: err.message }));