import { PrismaClient } from '@prisma/client';

// Next.js HMR re-evaluates this module on every change; without the global
// guard we'd leak a PrismaClient per reload and exhaust Postgres connections.
declare global {
  // eslint-disable-next-line no-var
  var __prisma__: PrismaClient | undefined;
}

export const prisma =
  global.__prisma__ ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') global.__prisma__ = prisma;
