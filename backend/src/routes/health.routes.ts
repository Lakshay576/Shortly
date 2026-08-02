import { Router, Request, Response } from 'express';
import { pool } from '../config/db';
import { redis } from '../config/redis';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  const checks = { db: false, redis: false };

  try {
    await pool.query('SELECT 1');
    checks.db = true;
  } catch {
    checks.db = false;
  }

  try {
    await redis.ping();
    checks.redis = true;
  } catch {
    checks.redis = false;
  }

  const healthy = checks.db && checks.redis;
  res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', checks });
});

export default router;