import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db/index';
import { users } from '@/db/schema';
import crypto from 'crypto';

const VALID_DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'] as const;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { diet, allergens, city, budget } = body ?? {};

    if (!VALID_DIETS.includes(diet)) {
      return NextResponse.json(
        { error: 'INVALID_DIET', allowed: VALID_DIETS },
        { status: 400 }
      );
    }

    const token = 'twg_' + crypto.randomBytes(16).toString('hex');
    const email = `eval_${crypto.randomBytes(6).toString('hex')}@twiggy.test`;

    const [user] = await db.insert(users).values({
      email,
      passwordHash: '',
      token,
      diet,
      allergens: Array.isArray(allergens) ? allergens : [],
      city: city ?? '',
      address: city ?? '',
      budget: typeof budget === 'number' ? budget : 500,
    }).returning();

    return NextResponse.json({ token, user_id: user.id });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'SERVER_ERROR', detail: e?.message ?? String(e) },
      { status: 500 }
    );
  }
}