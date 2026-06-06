import { Topbar } from '@/components/Topbar';
import { OrdersTable, type OrderRow } from '@/components/OrdersTable';
import { getSessionUser } from '@/lib/auth';
import { formatUsd } from '@/lib/format';
import { prisma } from '@/lib/prisma';

export default async function OrdersPage() {
  const user = await getSessionUser();
  const balance = user ? formatUsd(user.balance) : '0.00';

  const orders: OrderRow[] = user
    ? (await prisma.order.findMany({
        where:   { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take:    100,
        include: { service: { select: { name: true } } },
      })).map((o) => ({
        id:          o.id,
        serviceName: o.service.name,
        link:        o.link,
        quantity:    o.quantity,
        charge:      o.charge.toString(),
        status:      o.status,
        startCount:  o.startCount,
        remains:     o.remains,
        createdAt:   o.createdAt.toISOString(),
      }))
    : [];

  return (
    <>
      <Topbar title="Orders History" subtitle={`${orders.length} orders`} balance={balance} />
      <OrdersTable orders={orders} />
    </>
  );
}
