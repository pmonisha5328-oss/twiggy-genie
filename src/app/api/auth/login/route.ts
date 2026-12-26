import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { eq, or } from 'drizzle-orm';
import { db } from '@/db/index';
import { users } from '@/db/schema';

function hashPassword(pw: string) {
  return crypto.createHash('sha256').update(pw + 'twiggy-salt').digest('hex');
}

export async function POST(req: NextRequest) {
  try {
    const { identifier, email, phone, password } = await req.json();
    const id = String(identifier || email || phone || '').trim().toLowerCase();

    if (!id || !password) {
      return NextResponse.json({ error: 'CREDENTIALS_REQUIRED' }, { status: 400 });
    }

    const rows = await db
      .select()
      .from(users)
      .where(or(eq(users.email, id), eq(users.phone, String(identifier || phone || '').trim())))
      .limit(1);

    const user = rows[0];
    if (!user || user.passwordHash !== hashPassword(password)) {
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
    }

    return NextResponse.json({
      token: user.token,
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
    return NextResponse.json({ error: 'SERVER_ERROR', detail: e?.message ?? String(e) }, { status: 500 });
  }
}