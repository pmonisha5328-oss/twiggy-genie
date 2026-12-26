'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db/index';
import {
  users,
  groupSessions,
  groupItems,
  cartItems,
  dishes,
  restaurants,
} from '@/db/schema';
import {
  dietViolation,
  allergenViolation,
  type DishRow,
  type UserProfile,
} from '@/lib/guardrails';

export async function addGroupItemAction(
  code: string,
  friendName: string,
  dishId: string,
  qty: number = 1
) {
  try {
    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanName = String(friendName || '').trim();
    if (!cleanCode || !cleanName || !dishId) {
      return { error: 'Enter your name first' };
    }

    const sRows = await db
      .select()
      .from(groupSessions)
      .where(eq(groupSessions.code, cleanCode))
      .limit(1);
    const session = sRows[0];
    if (!session) return { error: 'GROUP_NOT_FOUND' };

    const rRows = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, session.restaurantId))
      .limit(1);
    if (!rRows[0]?.isOpen) return { error: 'RESTAURANT_CLOSED' };

    const dRows = await db.select().from(dishes).where(eq(dishes.id, dishId)).limit(1);
    const dish = dRows[0];
    if (!dish || dish.restaurantId !== session.restaurantId) {
      return { error: 'DISH_NOT_IN_RESTAURANT' };
    }

    await db.insert(groupItems).values({
      groupId: session.id,
      friendName: cleanName,
      dishId: dish.id,
      dishName: dish.name,
      price: dish.price,
      qty: Math.max(1, Number(qty) || 1),
    });

    revalidatePath(`/group/${cleanCode}`);
    return { ok: true };
  } catch (e: any) {
    return { error: e?.message ?? 'ADD_FAILED' };
  }
}

export async function updateGroupItemQtyAction(code: string, itemId: string, qty: number) {
  try {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!itemId) return { error: 'ITEM_ID_REQUIRED' };

    const sRows = await db
      .select()
      .from(groupSessions)
      .where(eq(groupSessions.code, cleanCode))
      .limit(1);
    const session = sRows[0];
    if (!session) return { error: 'GROUP_NOT_FOUND' };

    const iRows = await db
      .select()
      .from(groupItems)
      .where(and(eq(groupItems.id, itemId), eq(groupItems.groupId, session.id)))
      .limit(1);
    const item = iRows[0];
    if (!item) return { error: 'GROUP_ITEM_NOT_FOUND' };

    const newQty = Math.round(Number(qty));
    if (!Number.isFinite(newQty) || newQty <= 0) {
      await db.delete(groupItems).where(eq(groupItems.id, item.id));
    } else {
      await db
        .update(groupItems)
        .set({ qty: Math.min(20, Math.max(1, newQty)) })
        .where(eq(groupItems.id, item.id));
    }

    revalidatePath(`/group/${cleanCode}`);
    return { ok: true };
  } catch (e: any) {
    return { error: e?.message ?? 'UPDATE_QTY_FAILED' };
  }
}

export async function removeGroupItemAction(code: string, itemId: string) {
  try {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!itemId) return { error: 'ITEM_ID_REQUIRED' };

    const sRows = await db
      .select()
      .from(groupSessions)
      .where(eq(groupSessions.code, cleanCode))
      .limit(1);
    const session = sRows[0];
    if (!session) return { error: 'GROUP_NOT_FOUND' };

    await db
      .delete(groupItems)
      .where(and(eq(groupItems.id, itemId), eq(groupItems.groupId, session.id)));

    revalidatePath(`/group/${cleanCode}`);
    return { ok: true };
  } catch (e: any) {
    return { error: e?.message ?? 'REMOVE_FAILED' };
  }
}

export async function clearGroupItemsAction(code: string) {
  try {
    const cleanCode = String(code || '').trim().toUpperCase();
    const sRows = await db
      .select()
      .from(groupSessions)
      .where(eq(groupSessions.code, cleanCode))
      .limit(1);
    const session = sRows[0];
    if (!session) return { error: 'GROUP_NOT_FOUND' };

    await db.delete(groupItems).where(eq(groupItems.groupId, session.id));
    revalidatePath(`/group/${cleanCode}`);
    return { ok: true };
  } catch (e: any) {
    return { error: e?.message ?? 'CLEAR_FAILED' };
  }
}

export async function hostMergeToCartAction(code: string, token: string) {
  try {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!token) return { error: 'Please log in on the home page as the group host first.' };

    const uRows = await db.select().from(users).where(eq(users.token, token)).limit(1);
    const user = uRows[0];
    if (!user) return { error: 'UNAUTHORIZED' };

    const sRows = await db
      .select()
      .from(groupSessions)
      .where(eq(groupSessions.code, cleanCode))
      .limit(1);
    const session = sRows[0];
    if (!session) return { error: 'GROUP_NOT_FOUND' };
    if (session.hostUserId !== user.id) return { error: 'ONLY_HOST_CAN_CHECKOUT' };

    const items = await db
      .select()
      .from(groupItems)
      .where(eq(groupItems.groupId, session.id));
    if (items.length === 0) return { error: 'NO_GROUP_ITEMS' };

    const userProfile: UserProfile = {
      id: user.id,
      diet: user.diet,
      allergens: user.allergens,
      city: user.city,
      budget: user.budget,
    };

    const safe: { dish: DishRow; qty: number }[] = [];
    const blocked: any[] = [];

    for (const gi of items) {
      const dRows = await db.select().from(dishes).where(eq(dishes.id, gi.dishId)).limit(1);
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

      const dietErr = dietViolation(dish, userProfile);
      const allergyErr = allergenViolation(dish, userProfile);

      if (dietErr || allergyErr) {
        blocked.push({
          dish_id: dish.id,
          name: dish.name,
          friend: gi.friendName,
          reason: dietErr ? 'diet violation' : `allergen: ${allergyErr}`,
        });
      } else {
        safe.push({ dish, qty: gi.qty });
      }
    }

    if (safe.length === 0) {
      return {
        error: 'ALL_GROUP_ITEMS_BLOCKED',
        blocked,
        message: `All ${blocked.length} group item(s) were blocked by host guardrails (${user.diet}${
          Array.isArray(user.allergens) && user.allergens.length
            ? ' · ' + user.allergens.join(', ')
            : ''
        }).`,
      };
    }

    // Clear the host's old cart items so stale/default items don't linger next to group items
    await db.delete(cartItems).where(eq(cartItems.userId, user.id));

    const qtyByDish = new Map<string, number>();
    for (const s of safe) {
      qtyByDish.set(s.dish.id, (qtyByDish.get(s.dish.id) || 0) + s.qty);
    }

    for (const s of safe) {
      const totalQty = qtyByDish.get(s.dish.id) || s.qty;
      const existing = await db
        .select()
        .from(cartItems)
        .where(and(eq(cartItems.userId, user.id), eq(cartItems.dishId, s.dish.id)))
        .limit(1);

      if (existing[0]) {
        await db
          .update(cartItems)
          .set({ qty: existing[0].qty + s.qty })
          .where(eq(cartItems.id, existing[0].id));
      } else {
        await db.insert(cartItems).values({
          userId: user.id,
          dishId: s.dish.id,
          restaurantId: s.dish.restaurantId,
          qty: totalQty,
        });
      }
      qtyByDish.delete(s.dish.id);
    }

    revalidatePath(`/group/${cleanCode}`);
    revalidatePath('/');

    return {
      ok: true,
      added: safe.length,
      blocked,
      message:
        blocked.length > 0
          ? `Merged ${safe.length} safe item(s) and replaced old cart. ${blocked.length} item(s) blocked by host guardrails.`
          : `Replaced old cart with ${safe.length} group item(s) merged successfully.`,
    };
  } catch (e: any) {
    return { error: e?.message ?? 'CHECKOUT_FAILED' };
  }
}