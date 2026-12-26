import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { eq, or } from 'drizzle-orm';
import { db } from '@/db/index';
import { users } from '@/db/schema';

const VALID_DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'] as const;

function hashPassword(pw: string) {
  return crypto.createHash('sha256').update(pw + 'twiggy-salt').digest('hex');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, phone, city, address, password, diet, allergens, budget } = body ?? {};

    if (!name?.trim() || !email?.trim() || !phone?.trim() || !city?.trim()) {
      return NextResponse.json(
        { error: 'NAME_EMAIL_PHONE_CITY_REQUIRED' },
        { status: 400 }
      );
    }
    if (!password || String(password).length < 4) {
      return NextResponse.json(
        { error: 'PASSWORD_MIN4_REQUIRED' },
        { status: 400 }
      );
    }
    if (diet && !VALID_DIETS.includes(diet)) {
      return NextResponse.json({ error: 'INVALID_DIET', allowed: VALID_DIETS }, { status: 400 });
    }

    const cleanPhone = String(phone).trim();
    const cleanEmail = String(email).trim().toLowerCase();

    const existing = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanEmail), eq(users.phone, cleanPhone)))
      .limit(1);

    if (existing[0]) {
      return NextResponse.json(
        {
          error: 'ACCOUNT_ALREADY_EXISTS',
          detail: 'Account already exists for this email or phone. Please log in.',
        },
        { status: 409 }
      );
    }

    const allergensArr = Array.isArray(allergens)
      ? allergens.map((a: any) => String(a).trim()).filter(Boolean)
      : typeof allergens === 'string' && allergens.trim()
        ? allergens.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];

    const parsedBudget =
      typeof budget === 'number' && Number.isFinite(budget) && budget > 0
        ? Math.round(budget)
        : parseInt(String(budget || ''), 10) > 0
          ? parseInt(String(budget), 10)
          : 500;

    const token = 'twg_' + crypto.randomBytes(16).toString('hex');

    const [user] = await db
      .insert(users)
      .values({
        name: name.trim(),
        phone: cleanPhone,
        email: cleanEmail,
        passwordHash: hashPassword(String(password)),
        token,
        diet: diet || 'veg',
        allergens: allergensArr,
        city: city.trim(),
        address: (address || city || '').trim(),
        budget: parsedBudget,
      })
      .returning();

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        diet: user.diet,
        allergens: user.allergens,
        city: user.city,
        address: user.address,
        budget: user.budget,
      },
    });
    } catch (e: any) {
    const detail = e?.cause?.message || e?.cause || e?.message || String(e);
    console.error('[complete-signup] DB error:', detail, e);
    return NextResponse.json(
      { error: 'SERVER_ERROR', detail: String(detail) },
      { status: 500 }
    );
  }