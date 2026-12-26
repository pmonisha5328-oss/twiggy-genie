import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from '@/db/index';
import { users, orders, restaurants } from '@/db/schema';

export async function GET(req: NextRequest) {
  try {
    const token =
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() ||
      req.nextUrl.searchParams.get('token') ||
      '';
    if (!token) return NextResponse.json({ hasUsual: false }, { status: 401 });

    const uRows = await db.select().from(users).where(eq(users.token, token)).limit(1);
    const user = uRows[0];
    if (!user) return NextResponse.json({ hasUsual: false }, { status: 401 });

    const oRows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.userId, user.id), ne(orders.status, 'CANCELLED')))
      .orderBy(desc(orders.createdAt))
      .limit(1);

    const lastOrder = oRows[0];
    if (!lastOrder) return NextResponse.json({ hasUsual: false });

    let items: any[] = [];
    try {
      items = JSON.parse(lastOrder.itemsJson || '[]');
    } catch {
      items = [];
    }

    const rRows = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, lastOrder.restaurantId))
      .limit(1);

    return NextResponse.json({
      hasUsual: items.length > 0,
      restaurant_id: lastOrder.restaurantId,
      restaurant_name: rRows[0]?.name || lastOrder.restaurantId,
      items,
      total: lastOrder.total,
    });
  } catch (e: any) {
    return NextResponse.json({ hasUsual: false, error: e?.message }, { status: 500 });
  }
}