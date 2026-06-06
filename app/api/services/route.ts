import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const services = await prisma.service.findMany({
    where:   { visible: true, provider: { enabled: true } },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
    select: {
      id:          true,
      name:        true,
      category:    true,
      rate:        true,
      min:         true,
      max:         true,
      dripFeed:    true,
      description: true,
    },
  });

  // Decimal → string for safe JSON serialisation.
  const payload = services.map((s) => ({
    ...s,
    category: s.category ?? 'Uncategorised',
    rate:     s.rate.toString(),
  }));

  return NextResponse.json(payload);
}
