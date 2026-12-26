import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index';
import { groupSessions, groupItems, dishes, restaurants } from '@/db/schema';

export async function POST(req: NextRequest) {
  try {
    const { code, friendName, dishId, qty } = await req.json();
    if (!code || !friendName?.trim() || !dishId) {
      return NextResponse.json(
        { error: 'CODE_FRIEND_AND_DISH_REQUIRED' },
        { status: 400 }
      );
    }

    const cleanCode = String(code).trim().toUpperCase();
    const sRows = await db
      .select()
      .from(groupSessions)
      .where(eq(groupSessions.code, cleanCode))
      .limit(1);
    const session = sRows[0];
    if (!session) {
      return NextResponse.json({ error: 'GROUP_NOT_FOUND' }, { status: 404 });
    }

    const rRows = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, session.restaurantId))
      .limit(1);
    if (!rRows[0]?.isOpen) {
      return NextResponse.json({ error: 'RESTAURANT_CLOSED' }, { status: 400 });
    }

    const dRows = await db
      .select()
      .from(dishes)
      .where(eq(dishes.id, dishId))
      .limit(1);
    const dish = dRows[0];
    if (!dish || dish.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: 'DISH_NOT_IN_RESTAURANT' }, { status: 400 });
    }

    const [item] = await db
      .insert(groupItems)
      .values({
        groupId: session.id,
        friendName: String(friendName).trim(),
        dishId: dish.id,
        dishName: dish.name,
        price: dish.price,
        qty: Math.max(1, Number(qty) || 1),
      })
      .returning();

    return NextResponse.json({ ok: true, item });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'SERVER_ERROR', detail: e?.message ?? String(e) },
      { status: 500 }
    );
  }
}