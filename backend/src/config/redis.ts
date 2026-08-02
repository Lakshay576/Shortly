import Redis from 'ioredis';
import { config } from './env';
import { logger } from '../utils/logger';

const isTls = config.redis.url.startsWith('rediss://');
const tlsOption = isTls ? { tls: { rejectUnauthorized: false } } : {};

export const redis = new Redis(config.redis.url, {
  maxRetriesPerRequest: 3,
  retryStrategy(times: number) {
    return Math.min(times * 200, 2000);
  },
  ...tlsOption,
});

redis.on('connect', () => logger.info('Redis connected'));
redis.on('error', (err: Error) => logger.error('Redis error', { error: err.message }));

export const queueRedis = new Redis(config.redis.url, {
  maxRetriesPerRequest: null,
  ...tlsOption,
});

queueRedis.on('error', (err: Error) => logger.error('Queue Redis error', { error: err.message }));