'use server';

// =============================================================================
//  Server Action: topUpAction (dev/admin only)
// =============================================================================
//  Real top-ups in production go through Stripe / CryptoBot / etc. webhooks.
//  This is a manual credit so the dashboard is testable end-to-end without a
//  payment integration.
// =============================================================================

import { revalidatePath } from 'next/cache';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

const Schema = z.object({
  amount: z.coerce.number().positive().max(10_000),
});

export type TopUpResponse =
  | { ok: true; newBalance: string }
  | { ok: false; error: string };

export async function topUpAction(raw: unknown): Promise<TopUpResponse> {
  const parsed = Schema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Bad input' };

  const session = await getSessionUser();
  if (!session) return { ok: false, error: 'Not signed in' };
  // Strictly speaking only admins should hit this; in dev getSessionUser
  // returns an admin so this is a tautology, but the check is correct.
  if (session.role !== 'ADMIN') return { ok: false, error: 'Forbidden' };

  const amount = new Prisma.Decimal(parsed.data.amount);

  const newBalance = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: session.id }, select: { balance: true } });
    if (!user) throw new Error('User vanished');
    const next = user.balance.plus(amount);
    await tx.user.update({ where: { id: session.id }, data: { balance: next } });
    await tx.transaction.create({
      data: {
        userId:       session.id,
        type:         'DEPOSIT',
        amount,
        balanceAfter: next,
        note:         'Manual top-up (dev)',
      },
    });
    return next;
  });

  revalidatePath('/', 'layout');

  return { ok: true, newBalance: newBalance.toString() };
}
