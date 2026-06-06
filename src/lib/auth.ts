// =============================================================================
//  Session helper — STUB
// =============================================================================
//  Replace with your real auth (NextAuth.js, Lucia, Clerk, custom JWT…).
//  The Server Action only needs `{ id: string; role: UserRole }`.
// =============================================================================

import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';

export interface SessionUser {
  id: string;
  email: string;
  role: 'USER' | 'ADMIN';
}

export async function getSessionUser(): Promise<SessionUser | null> {
  // TODO: swap for your real session resolution.
  // Example with NextAuth: `const session = await getServerSession(authOptions);`
  const token = cookies().get('session')?.value;
  if (!token) return null;

  const user = await prisma.user.findUnique({
    where:  { id: token },
    select: { id: true, email: true, role: true },
  });
  return user;
}
