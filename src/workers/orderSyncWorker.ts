// =============================================================================
//  Order reconciliation worker
// =============================================================================
//  Runs as a stand-alone Node process: `npm run worker`.
//  Every 5 minutes it picks up open orders, batches them per provider, calls
//  multi-status, normalises the response, updates local rows, and credits
//  refunds (full on CANCELED, prorated on PARTIAL) via the Transaction ledger.
// =============================================================================

import { Worker, type Job } from 'bullmq';
import { Prisma, type OrderStatus } from '@prisma/client';

import { prisma } from '@/lib/prisma';
import {
  connection,
  ensureOrderSyncSchedule,
  QUEUE_ORDER_SYNC,
} from '@/lib/queue';
import {
  SmmProviderService,
  ProviderError,
  type ProviderOrderStatus,
  type StatusResult,
} from '@/services/SmmProviderService';

const BATCH_SIZE = 100;          // most providers cap multi-status around here
const OPEN_STATUSES: OrderStatus[] = ['PENDING', 'IN_PROGRESS'];

// ─── Status mapping ──────────────────────────────────────────────────────────

const mapStatus = (s: ProviderOrderStatus): OrderStatus | null => {
  switch (s) {
    case 'Completed':   return 'COMPLETED';
    case 'Partial':     return 'PARTIAL';
    case 'Canceled':    return 'CANCELED';
    case 'In progress':
    case 'Processing':  return 'IN_PROGRESS';
    case 'Pending':     return 'PENDING';
    default:            return null; // Unknown — leave alone
  }
};

// ─── Reconciliation ──────────────────────────────────────────────────────────

async function reconcileOnce(): Promise<{ checked: number; updated: number }> {
  const openOrders = await prisma.order.findMany({
    where: {
      status:          { in: OPEN_STATUSES },
      providerOrderId: { not: null, notIn: undefined },
      // DRY-* orders are local-only smoke tests; nothing to reconcile.
      NOT: { providerOrderId: { startsWith: 'DRY-' } },
    },
    include: { provider: true },
  });

  if (openOrders.length === 0) return { checked: 0, updated: 0 };

  // Group by providerId.
  const byProvider = new Map<string, typeof openOrders>();
  for (const o of openOrders) {
    if (!o.providerId || !o.provider?.enabled) continue;
    const bucket = byProvider.get(o.providerId) ?? [];
    bucket.push(o);
    byProvider.set(o.providerId, bucket);
  }

  let updated = 0;

  for (const [, group] of byProvider) {
    const head = group[0];
    if (!head?.provider) continue;
    const provider = head.provider;
    const client = new SmmProviderService({
      apiUrl: provider.apiUrl,
      apiKey: provider.apiKey,
    });

    // Chunk to respect provider limits.
    for (let i = 0; i < group.length; i += BATCH_SIZE) {
      const chunk = group.slice(i, i + BATCH_SIZE);
      const ids = chunk.map((o) => o.providerOrderId!).filter(Boolean);

      let statuses: StatusResult[];
      try {
        statuses = await client.checkStatuses(ids);
      } catch (e) {
        if (e instanceof ProviderError) {
          console.warn(`[order-sync] provider ${provider.name} error:`, e.message);
          continue;
        }
        throw e;
      }

      const byProviderOrderId = new Map(statuses.map((s) => [s.providerOrderId, s]));

      for (const order of chunk) {
        const status = byProviderOrderId.get(order.providerOrderId!);
        if (!status) continue;

        const next = mapStatus(status.status);
        if (!next) continue;

        const isDone = next === 'COMPLETED' || next === 'CANCELED' || next === 'PARTIAL';
        const wasDone = order.status === 'COMPLETED' || order.status === 'CANCELED' || order.status === 'PARTIAL';
        if (wasDone) continue;

        await applyOrderUpdate(order, next, status, isDone);
        updated++;
      }
    }
  }

  return { checked: openOrders.length, updated };
}

// ─── Per-order persistence (transactional + ledger-backed refunds) ───────────

async function applyOrderUpdate(
  order: { id: string; userId: string; charge: Prisma.Decimal; quantity: number; refundedAmount: Prisma.Decimal },
  next: OrderStatus,
  status: StatusResult,
  isDone: boolean,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        status:       next,
        startCount:   status.startCount ?? undefined,
        remains:      status.remains ?? undefined,
        lastSyncedAt: new Date(),
      },
    });

    if (!isDone) return;

    // Compute refund amount.
    let refund = new Prisma.Decimal(0);
    if (next === 'CANCELED') {
      // Full refund minus anything already refunded.
      refund = order.charge.minus(order.refundedAmount);
    } else if (next === 'PARTIAL' && status.remains != null) {
      // Prorated refund for undelivered units.
      const undelivered = Math.min(Math.max(status.remains, 0), order.quantity);
      refund = order.charge
        .mul(undelivered)
        .div(order.quantity)
        .toDecimalPlaces(6, Prisma.Decimal.ROUND_HALF_UP)
        .minus(order.refundedAmount);
    }

    if (refund.lte(0)) return;

    const user = await tx.user.findUnique({ where: { id: order.userId }, select: { balance: true } });
    if (!user) return;
    const newBalance = user.balance.plus(refund);

    await tx.user.update({ where: { id: order.userId }, data: { balance: newBalance } });
    await tx.order.update({
      where: { id: order.id },
      data:  { refundedAmount: order.refundedAmount.plus(refund) },
    });
    await tx.transaction.create({
      data: {
        userId:       order.userId,
        type:         'ORDER_REFUND',
        amount:       refund,
        balanceAfter: newBalance,
        orderId:      order.id,
        note:         next === 'CANCELED' ? 'Full refund (canceled)' : 'Partial refund',
      },
    });
  });
}

// ─── Boot ────────────────────────────────────────────────────────────────────

async function main() {
  await ensureOrderSyncSchedule();

  const worker = new Worker(
    QUEUE_ORDER_SYNC,
    async (job: Job) => {
      const started = Date.now();
      const result = await reconcileOnce();
      console.log(
        `[order-sync] ${job.name} done in ${Date.now() - started}ms — checked=${result.checked} updated=${result.updated}`,
      );
      return result;
    },
    {
      connection,
      concurrency: 1, // single-flight: no two reconciliations interleave
    },
  );

  worker.on('failed', (job, err) => {
    console.error(`[order-sync] job ${job?.id} failed:`, err);
  });

  // Graceful shutdown.
  const shutdown = async (signal: string) => {
    console.log(`[order-sync] received ${signal}, draining…`);
    await worker.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));

  console.log('[order-sync] worker started, schedule registered (*/5 * * * *)');
}

main().catch((e) => {
  console.error('[order-sync] fatal:', e);
  process.exit(1);
});
