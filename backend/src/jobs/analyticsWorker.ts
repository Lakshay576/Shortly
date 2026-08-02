import { Worker, Job } from 'bullmq';
import { UAParser } from 'ua-parser-js';
import crypto from 'crypto';
import { queueRedis } from '../config/redis';
import { CLICK_QUEUE_NAME } from './clickQueue';
import * as clickRepo from '../repositories/click.repository';
import * as urlRepo from '../repositories/url.repository';
import { logger } from '../utils/logger';
import { ClickEvent } from '../types/click.types';

function hashIp(ip?: string): string | undefined {
  if (!ip) return undefined;
  return crypto.createHash('sha256').update(ip).digest('hex');
}

function classifyDevice(deviceType: string | undefined): string {
  if (deviceType === 'mobile') return 'mobile';
  if (deviceType === 'tablet') return 'tablet';
  return 'desktop';
}

/**
 * Processes one click event: parses the user agent, hashes the IP for
 * privacy-safe storage, writes the raw event to `clicks`, upserts the
 * daily rollup, and bumps the denormalized click_count on `urls`.
 *
 * This runs entirely OFF the redirect request's critical path — it's a
 * separate process (`npm run worker`) pulling jobs off Redis.
 */
async function processClick(job: Job<ClickEvent>): Promise<void> {
  const { urlId, ip, userAgent, referrer } = job.data;

  const parser = new UAParser(userAgent || '');
  const uaResult = parser.getResult();

  await clickRepo.insertClick({
    urlId,
    ipHash: hashIp(ip),
    // Geo (country/city) is left null here — a real deployment would
    // resolve it via a GeoIP database (e.g. MaxMind) or an edge/CDN
    // header (e.g. CF-IPCountry) before this point. The schema already
    // has the columns ready for that; no migration needed to add it later.
    country: null,
    city: null,
    deviceType: classifyDevice(uaResult.device.type),
    browser: uaResult.browser.name || null,
    os: uaResult.os.name || null,
    referrer: referrer || null,
    userAgent: userAgent || null,
  });

  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  await clickRepo.incrementDailyRollup(urlId, today);

  // Denormalized counter for fast reads (e.g. "1,204 clicks" on a
  // dashboard list without joining/counting `clicks`). Safe to do
  // per-click here since this is off the hot path already; at very high
  // volume for a single hot link this could be batched further, but
  // that's an optimization for later, not a Phase 2 requirement.
  await urlRepo.incrementClickCountBatch(urlId, 1);
}

const worker = new Worker<ClickEvent>(CLICK_QUEUE_NAME, processClick, {
  connection: queueRedis,
  concurrency: 10,
});

worker.on('completed', (job) => {
  logger.debug('Click event processed', { jobId: job.id, urlId: job.data.urlId });
});

worker.on('failed', (job, err) => {
  logger.error('Click event processing failed', { jobId: job?.id, error: err.message });
});

logger.info('Analytics worker started, listening for click events');

process.on('SIGTERM', async () => {
  logger.info('Analytics worker shutting down');
  await worker.close();
  process.exit(0);
});