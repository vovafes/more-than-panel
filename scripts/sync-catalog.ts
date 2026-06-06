// =============================================================================
//  scripts/sync-catalog.ts
// =============================================================================
//  One-shot upsert of the provider catalog.
//
//  Usage:
//    PROVIDER_API_URL=https://morethanpanel.com/api/v2 \
//    PROVIDER_API_KEY=xxx \
//    PROVIDER_NAME="Morethanpanel" \
//    PROVIDER_MARGIN_PERCENT=50 \
//    npm run sync:catalog
//
//  Idempotent — relies on the unique (providerId, providerServiceId) index in
//  the Service table. Re-running updates rates & metadata in place.
//
//  This is READ-ONLY against the provider: it calls `action=services` only.
//  No orders are placed, no money is spent.
// =============================================================================

import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { SmmProviderService } from '@/services/SmmProviderService';

const D = Prisma.Decimal;

async function main() {
  const apiUrl = process.env.PROVIDER_API_URL;
  const apiKey = process.env.PROVIDER_API_KEY;
  const name   = process.env.PROVIDER_NAME ?? 'Provider';
  const margin = Number(process.env.PROVIDER_MARGIN_PERCENT ?? '50');

  if (!apiUrl || !apiKey) {
    console.error('PROVIDER_API_URL and PROVIDER_API_KEY are required.');
    process.exit(1);
  }
  if (!Number.isFinite(margin) || margin < 0) {
    console.error('PROVIDER_MARGIN_PERCENT must be a non-negative number.');
    process.exit(1);
  }

  // 1) Upsert the Provider row by (name + apiUrl).
  console.log(`[sync] provider: ${name} @ ${apiUrl}  (margin: +${margin}%)`);

  const existing = await prisma.provider.findFirst({ where: { apiUrl, name } });
  const provider = existing
    ? await prisma.provider.update({
        where: { id: existing.id },
        data:  { apiKey, marginPercent: new D(margin), enabled: true },
      })
    : await prisma.provider.create({
        data: { name, apiUrl, apiKey, marginPercent: new D(margin) },
      });

  // 2) Pull catalog.
  const client = new SmmProviderService({ apiUrl, apiKey });
  console.log('[sync] fetching services…');

  const remote = await client.fetchServices();
  console.log(`[sync] received ${remote.length} services from provider`);

  // 3) Upsert each row.
  const marginFactor = new D(1).plus(new D(margin).div(100));
  const INT32_MAX    = 2_147_483_647;
  // Sanity cap on per-1000 rate: anything above $1M is almost certainly a
  // provider data-entry error and pollutes the catalog. Skip those rows.
  const RATE_CEILING = new D(1_000_000);
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const s of remote) {
    const providerRate = new D(s.rate);
    if (providerRate.gt(RATE_CEILING) || providerRate.lt(0)) {
      skipped++;
      continue;
    }
    const ourRate = providerRate.mul(marginFactor).toDecimalPlaces(6, D.ROUND_HALF_UP);
    // Postgres `integer` is i32. Clamp to its range so absurd "unlimited"
    // ceilings (e.g. 1e14) from the provider don't break the upsert.
    const safeMin = Math.max(0, Math.min(s.min, INT32_MAX));
    const safeMax = Math.max(safeMin, Math.min(s.max, INT32_MAX));

    const result = await prisma.service.upsert({
      where: {
        providerId_providerServiceId: {
          providerId:        provider.id,
          providerServiceId: s.id,
        },
      },
      create: {
        provider:          { connect: { id: provider.id } },
        providerServiceId: s.id,
        name:              s.name,
        category:          s.category,
        providerRate,
        rate:              ourRate,
        min:               safeMin,
        max:               safeMax,
        dripFeed:          s.dripFeed,
        refill:            s.refill,
        cancel:            s.cancel,
        description:       null,
      },
      update: {
        name:         s.name,
        category:     s.category,
        providerRate,
        rate:         ourRate,
        min:          safeMin,
        max:          safeMax,
        dripFeed:     s.dripFeed,
        refill:       s.refill,
        cancel:       s.cancel,
      },
    });

    if (result.createdAt.getTime() === result.updatedAt.getTime()) created++;
    else updated++;
  }

  console.log(`[sync] done — created=${created} updated=${updated} skipped=${skipped} total=${remote.length}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error('[sync] fatal:', e);
  process.exit(1);
});
