import { Queue } from 'bullmq';
import { queueRedis } from '../config/redis';
import { ClickEvent } from '../types/click.types';

export const CLICK_QUEUE_NAME = 'click-events';

export const clickQueue = new Queue<ClickEvent>(CLICK_QUEUE_NAME, { connection: queueRedis });

/**
 * Fire-and-forget: pushes a click event onto the queue and returns.
 * add() itself is just a fast Redis write, not a wait for processing —
 * safe to await without meaningfully affecting redirect latency. The
 * actual DB write happens later, in jobs/analyticsWorker.ts, running as
 * a completely separate process.
 */
export async function enqueueClickEvent(event: ClickEvent): Promise<void> {
  await clickQueue.add('click', event, {
    removeOnComplete: 1000,
    removeOnFail: 5000,
    attempts: 3,
    backoff: { type: 'exponential', delay: 500 },
  });
}