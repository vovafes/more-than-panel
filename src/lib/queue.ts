// =============================================================================
//  BullMQ queue registry
// =============================================================================
//  We pass connection OPTIONS (not a Redis instance) to BullMQ — it bundles its
//  own ioredis copy, and handing it our top-level Redis instance triggers a
//  cross-package type mismatch.
// =============================================================================

import { Queue, type ConnectionOptions } from 'bullmq';

export const connection: ConnectionOptions = (() => {
  const url = process.env.REDIS_URL ?? 'redis://localhost:6379';
  // BullMQ requires this to be null for blocking commands.
  return { url, maxRetriesPerRequest: null };
})();

export const QUEUE_ORDER_SYNC = 'order-sync';

let orderSyncQueue: Queue | null = null;
export const getOrderSyncQueue = (): Queue => {
  if (orderSyncQueue) return orderSyncQueue;
  orderSyncQueue = new Queue(QUEUE_ORDER_SYNC, { connection });
  return orderSyncQueue;
};

/** Idempotent: schedules a repeating reconciliation job every 5 minutes. */
export async function ensureOrderSyncSchedule(): Promise<void> {
  const queue = getOrderSyncQueue();
  await queue.upsertJobScheduler(
    'order-sync:5m',
    { pattern: '*/5 * * * *' },
    { name: 'reconcile', data: {} },
  );
}
