import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db/index';
import { users, groupSessions, groupItems, cartItems, dishes } from '@/db/schema';
import {
  dietViolation,
  allergenViolation,
  type DishRow,
  type UserProfile,
} from '@/lib/guardrails';

export async function POST(req: NextRequest) {
  try {
    const { code, token } = await req.json();
    if (!code || !token) {
      return NextResponse.json(
        { error: 'CODE_AND_TOKEN_REQUIRED' },
        { status: 400 }
      );
    }

    const cleanCode = String(code).trim().toUpperCase();

    const uRows = await db
      .select()
      .from(users)
      .where(eq(users.token, token))
      .limit(1);
    const user = uRows[0];
    if (!user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const sRows = await db
      .select()
      .from(groupSessions)
      .where(eq(groupSessions.code, cleanCode))
      .limit(1);
    const session = sRows[0];
    if (!session) {
      return NextResponse.json({ error: 'GROUP_NOT_FOUND' }, { status: 404 });
    }
    if (session.hostUserId !== user.id) {
      return NextResponse.json({ error: 'ONLY_HOST_CAN_CHECKOUT' }, { status: 403 });
    }

    const items = await db
      .select()
      .from(groupItems)
      .where(eq(groupItems.groupId, session.id));
    if (items.length === 0) {
      return NextResponse.json({ error: 'NO_GROUP_ITEMS' }, { status: 400 });
    }

    const userProfile: UserProfile = {
      id: user.id,
      diet: user.diet,
      allergens: user.allergens,
      city: user.city,
      budget: user.budget,
    };

    const blocked: any[] = [];
    let added = 0;

    for (const gi of items) {
      const dRows = await db
        .select()
        .from(dishes)
        .where(eq(dishes.id, gi.dishId))
        .limit(1);
      if (!dRows[0]) continue;
      const dr = dRows[0];
      const dish: DishRow = {
        id: dr.id,
        restaurantId: dr.restaurantId,
        name: dr.name,
        vegType: dr.vegType,
        jainFriendly: !!dr.jainFriendly,
        spiceLevel: dr.spiceLevel,
        allergens: dr.allergens ?? '',
        price: dr.price,
        prepMinutes: dr.prepMinutes,
        rating: dr.rating,
      };

      if (dietViolation(dish, userProfile) || allergenViolation(dish, userProfile)) {
        blocked.push({
          dish_id: dish.id,
          name: dish.name,
          friend: gi.friendName,
        });
        continue;
      }

      const existing = await db
        .select()
        .from(cartItems)
        .where(and(eq(cartItems.userId, user.id), eq(cartItems.dishId, dish.id)))
        .limit(1);

      if (existing[0]) {
        await db
          .update(cartItems)
          .set({ qty: existing[0].qty + gi.qty })
          .where(eq(cartItems.id, existing[0].id));
      } else {
        await db.insert(cartItems).values({
          userId: user.id,
          dishId: dish.id,
          restaurantId: dish.restaurantId,
          qty: gi.qty,
        });
      }
      added++;
    }

    return NextResponse.json({
      ok: true,
      added,
      blocked_by_guardrails: blocked,
      message:
        blocked.length > 0
          ? `Added ${added} items. ${blocked.length} items blocked by your host diet/allergen guardrails.`
          : `All ${added} group items merged into your cart.`,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'SERVER_ERROR', detail: e?.message ?? String(e) },
      { status: 500 }
    );
  }
}