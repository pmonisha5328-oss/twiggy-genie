import { Suspense } from 'react';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index';
import {
  groupSessions,
  groupItems,
  restaurants,
  dishes,
  users,
} from '@/db/schema';
import {
  dietViolation,
  allergenViolation,
  type DishRow,
  type UserProfile,
} from '@/lib/guardrails';
import GroupClient from './group-client';

function normalizeAllergens(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map(a => String(a)) : [];
}

function userFriendlyDietReason(diet: string, vegType: string, jainFriendly: boolean) {
  if (diet === 'jain' && vegType === 'veg' && !jainFriendly) return 'not Jain-friendly';
  if (diet === 'veg' && vegType !== 'veg') return `contains ${vegType}`;
  if (diet === 'eggetarian' && vegType === 'nonveg') return 'non-veg (host is eggetarian)';
  if (diet === 'jain' && vegType !== 'veg') return `non-veg (${vegType})`;
  return `diet violation (${vegType})`;
}

async function GroupCodeResolver({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cleanCode = String(code || '').trim().toUpperCase();

  try {
    const sRows = await db
      .select()
      .from(groupSessions)
      .where(eq(groupSessions.code, cleanCode))
      .limit(1);
    const session = sRows[0];

    if (!session) {
      return (
        <GroupClient
          code={cleanCode}
          initialSession={null}
          initialItems={[]}
          initialMenu={[]}
          initialHost={null}
          initialError="Group order not found"
        />
      );
    }

    const rRows = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, session.restaurantId))
      .limit(1);

    const hostRows = await db
      .select()
      .from(users)
      .where(eq(users.id, session.hostUserId))
      .limit(1);
    const host = hostRows[0];

    const hostProfile: UserProfile | null = host
      ? {
          id: host.id,
          diet: host.diet,
          allergens: normalizeAllergens(host.allergens),
          city: host.city,
          budget: host.budget,
        }
      : null;

    const items = await db
      .select()
      .from(groupItems)
      .where(eq(groupItems.groupId, session.id));

    const menuRows = await db
      .select()
      .from(dishes)
      .where(eq(dishes.restaurantId, session.restaurantId));

    const menu = menuRows.map(d => {
      const dishRow: DishRow = {
        id: d.id,
        restaurantId: d.restaurantId,
        name: d.name,
        vegType: d.vegType,
        jainFriendly: !!d.jainFriendly,
        spiceLevel: d.spiceLevel,
        allergens: d.allergens ?? '',
        price: d.price,
        prepMinutes: d.prepMinutes,
        rating: d.rating,
      };
      const dietErr = hostProfile ? dietViolation(dishRow, hostProfile) : null;
      const allergyErr = hostProfile ? allergenViolation(dishRow, hostProfile) : null;
      let reason: string | null = null;
      if (dietErr) {
        reason = userFriendlyDietReason(hostProfile!.diet, d.vegType, !!d.jainFriendly);
      } else if (allergyErr) {
        reason = `contains ${allergyErr}`;
      }
      return {
        id: d.id,
        name: d.name,
        price: d.price,
        veg_type: d.vegType,
        jain_friendly: d.jainFriendly,
        spice_level: d.spiceLevel,
        allergens: d.allergens,
        unsafe_for_host: !!reason,
        host_block_reason: reason,
      };
    });

    const menuMap = new Map(menu.map(m => [m.id, m]));

    return (
      <GroupClient
        code={cleanCode}
        initialSession={{
          id: session.id,
          code: session.code,
          restaurant_id: session.restaurantId,
          restaurant_name: rRows[0]?.name || session.restaurantId,
          is_open: rRows[0]?.isOpen ?? false,
        }}
        initialItems={items.map(it => {
          const m = menuMap.get(it.dishId);
          return {
            id: it.id,
            friendName: it.friendName,
            dishId: it.dishId,
            dishName: it.dishName,
            price: it.price,
            qty: it.qty,
            unsafe_for_host: m?.unsafe_for_host ?? false,
            host_block_reason: m?.host_block_reason ?? null,
          };
        })}
        initialMenu={menu}
        initialHost={
          host
            ? {
                name: host.name || host.email,
                diet: host.diet,
                allergens: normalizeAllergens(host.allergens),
              }
            : null
        }
        initialError=""
      />
    );
  } catch (e: any) {
    return (
      <GroupClient
        code={cleanCode}
        initialSession={null}
        initialItems={[]}
        initialMenu={[]}
        initialHost={null}
        initialError={`DB error: ${e?.message || 'Failed to load group order'}`}
      />
    );
  }
}

export default function GroupOrderPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#FFF8F0] text-slate-900 p-4 md:p-8 flex items-center justify-center">
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm px-6 py-4 text-sm font-semibold text-slate-600">
            Loading group order…
          </div>
        </main>
      }
    >
      <GroupCodeResolver params={params} />
    </Suspense>
  );
}