// =============================================================================
//  Session helper
// =============================================================================
//  In development we auto-upsert a `dev@local` admin user so the dashboard is
//  fully usable without a real auth flow wired up. In production this falls
//  back to a real cookie-based session (replace with NextAuth/Lucia/etc.).
// =============================================================================

import { cookies } from 'next/headers';
import type { Prisma, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  apiKey: string;
  balance: Prisma.Decimal;
}

const SESSION_COOKIE = 'session';
const DEV_USER_EMAIL = 'dev@local';

const isProduction = () => process.env.NODE_ENV === 'production';

export async function getSessionUser(): Promise<SessionUser | null> {
  if (!isProduction()) return getOrCreateDevUser();

  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const user = await prisma.user.findUnique({
    where:  { id: token },
    select: { id: true, email: true, name: true, role: true, apiKey: true, balance: true },
  });
  return user;
}

export async function requireSessionUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) throw new Error('Unauthenticated');
  return u;
}

async function getOrCreateDevUser(): Promise<SessionUser> {
  const user = await prisma.user.upsert({
    where:  { email: DEV_USER_EMAIL },
    update: {},
    create: {
      email:        DEV_USER_EMAIL,
      passwordHash: '',                // unused in dev
      name:         'Dev User',
      role:         'ADMIN',
      balance:      100,               // start with $100 to play with
    },
    select: { id: true, email: true, name: true, role: true, apiKey: true, balance: true },
  });
  return user;
}
