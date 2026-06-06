import type { Prisma } from '@prisma/client';

export const formatUsd = (d: Prisma.Decimal | number | string, dp = 2): string =>
  Number(d).toFixed(dp);
