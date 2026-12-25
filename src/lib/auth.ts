import type { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index';
import { users } from '@/db/schema';

export async function getUserFromRequest(req: NextRequest) {
  const auth = req.headers.get('authorization');
  console.log('[auth] header =', auth);

  if (!auth) return null;
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;

  const token = m[1].trim();
  const rows = await db.select().from(users).where(eq(users.token, token)).limit(1);
  console.log('[auth] token =', token, '| rows =', rows.length);
  return rows[0] ?? null;
}

export function unauthorized() {
  return new Response(JSON.stringify({ error: 'UNAUTHORIZED' }), {
    status: 401,
    headers: { 'content-type': 'application/json' },
  });
}