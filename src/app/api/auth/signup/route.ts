import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index';
import { users } from '@/db/schema';

const VALID_DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'] as const;

function hashPassword(pw: string) {
  return crypto.createHash('sha256').update(pw + 'twiggy-salt').digest('hex');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password, diet, allergens, city, address, budget } = body ?? {};

    if (!email || !password) {
      return NextResponse.json({ error: 'EMAIL_PASSWORD_REQUIRED' }, { status: 400 });
    }
    if (!VALID_DIETS.includes(diet)) {
      return NextResponse.json({ error: 'INVALID_DIET', allowed: VALID_DIETS }, { status: 400 });
    }

    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing[0]) {
      return NextResponse.json({ error: 'EMAIL_TAKEN' }, { status: 409 });
    }

    const token = 'twg_' + crypto.randomBytes(16).toString('hex');
    const allergensArr = Array.isArray(allergens)
      ? allergens
      : typeof allergens === 'string' && allergens.trim()
        ? allergens.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];

    const [user] = await db
      .insert(users)
      .values({
        email,
        passwordHash: hashPassword(password),
        token,
        diet,
        allergens: allergensArr,
        city: city ?? '',
        address: address ?? '',
        budget: typeof budget === 'number' ? budget : 500,
      })
      .returning();

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        diet: user.diet,
        allergens: user.allergens,
        city: user.city,
        address: user.address,
        budget: user.budget,
      },
    });
  } catch (e: any) {
    return NextResponse.json({ error: 'SERVER_ERROR', detail: e?.message ?? String(e) }, { status: 500 });
  }
}