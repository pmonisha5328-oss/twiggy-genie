import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db/index';
import { users, cartItems, dishes } from '@/db/schema';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token, action, dishId, qty } = body ?? {};
    if (!token) return NextResponse.json({ error: 'TOKEN_REQUIRED' }, { status: 401 });

    const uRows = await db.select().from(users).where(eq(users.token, token)).limit(1);
    const user = uRows[0];
    if (!user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    if (action === 'clear') {
      await db.delete(cartItems).where(eq(cartItems.userId, user.id));
    } else if (action === 'remove' && dishId) {
      await db
        .delete(cartItems)
        .where(and(eq(cartItems.userId, user.id), eq(cartItems.dishId, String(dishId))));
    } else if ((action === 'set_qty' || action === 'increment' || action === 'decrement') && dishId) {
      const rows = await db
        .select()
        .from(cartItems)
        .where(and(eq(cartItems.userId, user.id), eq(cartItems.dishId, String(dishId))))
        .limit(1);
      const existing = rows[0];

      if (existing) {
        let newQty =
          action === 'set_qty'
            ? Number(qty)
            : action === 'increment'
              ? existing.qty + 1
              : existing.qty - 1;

        if (!Number.isFinite(newQty)) newQty = existing.qty;
        if (newQty <= 0) {
          await db.delete(cartItems).where(eq(cartItems.id, existing.id));
        } else {
          newQty = Math.min(20, Math.max(1, Math.round(newQty)));
          await db.update(cartItems).set({ qty: newQty }).where(eq(cartItems.id, existing.id));
        }
      }
    }

    const items = await db.select().from(cartItems).where(eq(cartItems.userId, user.id));
    if (items.length === 0) {
      return NextResponse.json({ ok: true, items: [], total: 0 });
    }

    const dRows = await db.select().from(dishes).where(inArray(dishes.id, items.map(i => i.dishId)));
    const map = new Map(dRows.map(d => [d.id, d]));

    const detailed = items.map(i => {
      const d = map.get(i.dishId);
      return {
        dish_id: i.dishId,
        name: d?.name ?? i.dishId,
        qty: i.qty,
        unit_price: d?.price ?? 0,
        line_total: (d?.price ?? 0) * i.qty,
        restaurant_id: i.restaurantId,
      };
    });
    const total = detailed.reduce((s, x) => s + x.line_total, 0);
    return NextResponse.json({ ok: true, items: detailed, total });
  } catch (e: any) {
    return NextResponse.json({ error: 'SERVER_ERROR', detail: e?.message }, { status: 500 });
  }
}