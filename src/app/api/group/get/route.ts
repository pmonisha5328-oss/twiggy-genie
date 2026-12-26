import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index';
import { groupSessions, groupItems, restaurants, dishes } from '@/db/schema';

export async function GET(req: NextRequest) {
  try {
    const code = (req.nextUrl.searchParams.get('code') || '').trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: 'CODE_REQUIRED' }, { status: 400 });
    }

    const sRows = await db
      .select()
      .from(groupSessions)
      .where(eq(groupSessions.code, code))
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

    const items = await db
      .select()
      .from(groupItems)
      .where(eq(groupItems.groupId, session.id));

    const menu = await db
      .select()
      .from(dishes)
      .where(eq(dishes.restaurantId, session.restaurantId));

    return NextResponse.json({
      ok: true,
      session: {
        id: session.id,
        code: session.code,
        restaurant_id: session.restaurantId,
        restaurant_name: rRows[0]?.name || session.restaurantId,
        is_open: rRows[0]?.isOpen ?? false,
      },
      items: items.map(it => ({
        id: it.id,
        friendName: it.friendName,
        dishId: it.dishId,
        dishName: it.dishName,
        price: it.price,
        qty: it.qty,
      })),
      menu: menu.map(d => ({
        id: d.id,
        name: d.name,
        price: d.price,
        veg_type: d.vegType,
        jain_friendly: d.jainFriendly,
        spice_level: d.spiceLevel,
        allergens: d.allergens,
      })),
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'SERVER_ERROR', detail: e?.message ?? String(e) },
      { status: 500 }
    );
  }
}