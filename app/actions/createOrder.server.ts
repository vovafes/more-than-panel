'use server';

// =============================================================================
//  Server Action: createOrderAction
// =============================================================================
//  Lifecycle:
//   1. Validate input with Zod.
//   2. Resolve session → userId (NEVER trust a userId from the client).
//   3. Atomic DB transaction: load user + service FOR UPDATE-style consistency,
//      check balance, debit wallet, write append-only Transaction row, create
//      Order in PENDING. Return the freshly-minted orderId.
//   4. OUTSIDE the transaction (network is slow), call the provider.
//   5. On success → patch Order with providerOrderId + IN_PROGRESS.
//      On failure → second atomic transaction: credit wallet back, write
//      refund Transaction row, mark Order CANCELED.
// =============================================================================

import { revalidatePath } from 'next/cache';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { SmmProviderService } from '@/services/SmmProviderService';
import { getSessionUser } from '@/lib/auth'; // your session helper

// ─── Input contract ──────────────────────────────────────────────────────────

const CreateOrderSchema = z.object({
  serviceId: z.string().cuid(),
  link:      z.string().url().max(2048),
  quantity:  z.number().int().positive().max(10_000_000),
});

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

export type CreateOrderResponse =
  | { ok: true; orderId: string; charge: string; newBalance: string }
  | { ok: false; error: string; code: CreateOrderErrorCode };

export type CreateOrderErrorCode =
  | 'VALIDATION'
  | 'UNAUTHENTICATED'
  | 'SERVICE_NOT_FOUND'
  | 'OUT_OF_RANGE'
  | 'INSUFFICIENT_BALANCE'
  | 'PROVIDER_REJECTED'
  | 'INTERNAL';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const D = Prisma.Decimal;
type Decimal = Prisma.Decimal;

/** Charge = unit rate (per 1000) × quantity / 1000, rounded to 6 dp. */
const computeCharge = (ratePerThousand: Decimal, quantity: number): Decimal =>
  ratePerThousand.mul(quantity).div(1000).toDecimalPlaces(6, D.ROUND_HALF_UP);

// ─── Action ──────────────────────────────────────────────────────────────────

export async function createOrderAction(raw: unknown): Promise<CreateOrderResponse> {
  // 1) Validate.
  const parsed = CreateOrderSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION', error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }
  const { serviceId, link, quantity } = parsed.data;

  // 2) Auth.
  const session = await getSessionUser();
  if (!session) return { ok: false, code: 'UNAUTHENTICATED', error: 'Not signed in' };
  const userId = session.id;

  // 3) Atomic debit + order creation.
  let orderId: string;
  let charge: Decimal;
  let newBalance: Decimal;
  let providerApiUrl: string;
  let providerApiKey: string;
  let providerServiceId: string;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const service = await tx.service.findUnique({
          where:   { id: serviceId },
          include: { provider: true },
        });
        if (!service || !service.visible) {
          throw new ActionError('SERVICE_NOT_FOUND', 'Service unavailable');
        }
        if (!service.provider || !service.provider.enabled) {
          throw new ActionError('SERVICE_NOT_FOUND', 'Provider disabled');
        }
        if (quantity < service.min || quantity > service.max) {
          throw new ActionError(
            'OUT_OF_RANGE',
            `Quantity must be between ${service.min} and ${service.max}`,
          );
        }

        const charge = computeCharge(service.rate, quantity);

        const user = await tx.user.findUnique({ where: { id: userId } });
        if (!user) throw new ActionError('UNAUTHENTICATED', 'User not found');
        if (user.balance.lt(charge)) {
          throw new ActionError('INSUFFICIENT_BALANCE', 'Insufficient balance');
        }

        const newBalance = user.balance.minus(charge);

        await tx.user.update({
          where: { id: userId },
          data:  { balance: newBalance },
        });

        const order = await tx.order.create({
          data: {
            userId,
            serviceId:  service.id,
            providerId: service.providerId,
            link,
            quantity,
            unitRate:   service.rate,
            charge,
            status:     'PENDING',
          },
          select: { id: true },
        });

        await tx.transaction.create({
          data: {
            userId,
            type:         'ORDER_DEBIT',
            amount:       charge.neg(),
            balanceAfter: newBalance,
            orderId:      order.id,
            note:         `Order #${order.id} — ${service.name} × ${quantity}`,
          },
        });

        return {
          orderId:           order.id,
          charge,
          newBalance,
          providerApiUrl:    service.provider.apiUrl,
          providerApiKey:    service.provider.apiKey,
          providerServiceId: service.providerServiceId,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    ({ orderId, charge, newBalance, providerApiUrl, providerApiKey, providerServiceId } = result);
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, code: e.code, error: e.message };
    console.error('[createOrderAction] debit tx failed', e);
    return { ok: false, code: 'INTERNAL', error: 'Internal error' };
  }

  // 4) Call provider (outside DB tx — network is slow + retryable).
  //    PROVIDER_DRY_RUN=true short-circuits the upstream call so QA orders
  //    don't burn real money. Use it for end-to-end testing of the wallet
  //    + order lifecycle without involving the provider.
  let providerResult;
  if (process.env.PROVIDER_DRY_RUN === 'true') {
    providerResult = { ok: true as const, providerOrderId: `DRY-${orderId.slice(0, 8)}` };
  } else {
    const client = new SmmProviderService({ apiUrl: providerApiUrl, apiKey: providerApiKey });
    try {
      providerResult = await client.createOrder({ serviceId: providerServiceId, link, quantity });
    } catch (e) {
      providerResult = { ok: false as const, error: (e as Error).message };
    }
  }

  // 5a) Provider accepted.
  if (providerResult.ok) {
    await prisma.order.update({
      where: { id: orderId },
      data:  {
        providerOrderId: providerResult.providerOrderId,
        status:          'IN_PROGRESS',
      },
    });
    revalidatePath('/dashboard/orders');
    revalidatePath('/dashboard');
    return {
      ok:         true,
      orderId,
      charge:     charge.toString(),
      newBalance: newBalance.toString(),
    };
  }

  // 5b) Provider rejected → refund wallet + write compensating ledger entry.
  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) return;
      const refunded = user.balance.plus(charge);
      await tx.user.update({ where: { id: userId }, data: { balance: refunded } });
      await tx.order.update({
        where: { id: orderId },
        data:  { status: 'CANCELED', refundedAmount: charge, meta: { providerError: providerResult.error } },
      });
      await tx.transaction.create({
        data: {
          userId,
          type:         'ORDER_REFUND',
          amount:       charge,
          balanceAfter: refunded,
          orderId,
          note:         `Auto-refund: provider rejected — ${providerResult.error}`,
        },
      });
    });
  } catch (e) {
    // If the compensating tx itself fails the order is left orphaned in PENDING
    // — the cron reconciliation worker will pick it up and finish the refund.
    console.error('[createOrderAction] refund tx failed', e);
  }

  revalidatePath('/dashboard/orders');
  return { ok: false, code: 'PROVIDER_REJECTED', error: providerResult.error };
}

// ─── Internal ────────────────────────────────────────────────────────────────

class ActionError extends Error {
  constructor(readonly code: CreateOrderErrorCode, message: string) {
    super(message);
  }
}
