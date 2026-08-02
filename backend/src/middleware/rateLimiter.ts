import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { redis } from '../config/redis';
import { config } from '../config/env';

interface LimiterOptions {
  windowMs: number;
  max: number;
  prefix: string;
}

function makeLimiter({ windowMs, max, prefix }: LimiterOptions) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    store: new RedisStore({
      // @ts-expect-error - ioredis call signature is compatible at runtime
      sendCommand: (...args: string[]) => redis.call(...args),
      prefix: `rl:${prefix}:`,
    }),
    message: { success: false, error: { message: 'Too many requests, please try again later.' } },
  });
}

export const generalLimiter = makeLimiter({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  prefix: 'general',
});

export const authLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  prefix: 'auth',
});

export const publicLimiter = makeLimiter({
  windowMs: 60 * 1000,
  max: 30,
  prefix: 'public',
});