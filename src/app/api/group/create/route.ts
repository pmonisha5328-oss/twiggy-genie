import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index';
import { users, restaurants, groupSessions } from '@/db/schema';

function genCode() {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

export async function POST(req: NextRequest) {
  try {
    const { token, restaurant_id } = await req.json();
    if (!token || !restaurant_id) {
      return NextResponse.json({ error: 'TOKEN_AND_RESTAURANT_REQUIRED' }, { status: 400 });
    }
    const uRows = await db.select().from(users).where(eq(users.token, token)).limit(1);
    const user = uRows[0];
    if (!user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const rRows = await db.select().from(restaurants).where(eq(restaurants.id, restaurant_id)).limit(1);
    const r = rRows[0];
    if (!r) return NextResponse.json({ error: 'RESTAURANT_NOT_FOUND' }, { status: 404 });
    if (!r.isOpen) return NextResponse.json({ error: 'RESTAURANT_CLOSED' }, { status: 400 });

    const code = genCode();
    const [session] = await db
      .insert(groupSessions)
      .values({ code, hostUserId: user.id, restaurantId: r.id })
      .returning();

    return NextResponse.json({
      ok: true,
      group_id: session.id,
      code: session.code,
      restaurant_id: r.id,
      restaurant_name: r.name,
      share_path: `/group/${session.code}`,
    });
  } catch (e: any) {
    return NextResponse.json({ error: 'SERVER_ERROR', detail: e?.message }, { status: 500 });
  }
}