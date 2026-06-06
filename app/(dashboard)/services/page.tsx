import { Topbar } from '@/components/Topbar';
import { ServicesTable, type ServiceRow } from '@/components/ServicesTable';
import { getSessionUser } from '@/lib/auth';
import { formatUsd } from '@/lib/format';
import { prisma } from '@/lib/prisma';

export default async function ServicesPage() {
  const user = await getSessionUser();
  const balance = user ? formatUsd(user.balance) : '0.00';

  const services: ServiceRow[] = (await prisma.service.findMany({
    where:   { visible: true, provider: { enabled: true } },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
    select: {
      id: true, name: true, category: true, rate: true, min: true, max: true, dripFeed: true,
    },
  })).map((s) => ({
    id:       s.id,
    name:     s.name,
    category: s.category ?? 'Uncategorised',
    rate:     s.rate.toString(),
    min:      s.min,
    max:      s.max,
    dripFeed: s.dripFeed,
  }));

  return (
    <>
      <Topbar title="Services" subtitle="The full catalog, browsable." balance={balance} />
      <ServicesTable services={services} />
    </>
  );
}
