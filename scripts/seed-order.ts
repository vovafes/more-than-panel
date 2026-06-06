import { Prisma } from '@prisma/client';
import { prisma } from '../src/lib/prisma';

async function main() {
  const user = await prisma.user.findUnique({ where: { email: 'dev@local' } });
  if (!user) throw new Error('no dev user');
  const service = await prisma.service.findFirst({
    where:   { visible: true, rate: { lt: 5, gt: 0 } },
    orderBy: { rate: 'asc' },
  });
  if (!service) throw new Error('no services');

  const quantity = 1000;
  const unitRate = service.rate;
  const charge = unitRate.mul(quantity).div(1000).toDecimalPlaces(6, Prisma.Decimal.ROUND_HALF_UP);

  await prisma.$transaction(async (tx) => {
    const next = user.balance.minus(charge);
    await tx.user.update({ where: { id: user.id }, data: { balance: next } });
    const order = await tx.order.create({
      data: {
        userId:           user.id,
        serviceId:        service.id,
        providerId:       service.providerId,
        providerOrderId:  `DRY-${Date.now()}`,
        link:             'https://instagram.com/test-account',
        quantity,
        unitRate,
        charge,
        status:           'IN_PROGRESS',
        startCount:       0,
        remains:          quantity,
      },
    });
    await tx.transaction.create({
      data: {
        userId:       user.id,
        type:         'ORDER_DEBIT',
        amount:       charge.neg(),
        balanceAfter: next,
        orderId:      order.id,
        note:         `Test order — ${service.name}`,
      },
    });
    console.log(`Inserted order ${order.id}, charged ${charge.toString()}, new balance ${next.toString()}`);
  });
  await prisma.$disconnect();
}
main().catch(e => { console.error(e); process.exit(1); });
