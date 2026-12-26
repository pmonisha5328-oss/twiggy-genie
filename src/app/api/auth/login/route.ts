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
    const body = await req.json();
    const rawId = String(body?.identifier || body?.email || body?.phone || '').trim();
    const password = String(body?.password || '');

    if (!rawId || !password) {
      return NextResponse.json({ error: 'CREDENTIALS_REQUIRED' }, { status: 400 });
    }

    const rows = await db
      .select()
      .from(users)
      .where(or(eq(users.email, rawId.toLowerCase()), eq(users.phone, rawId)))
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
    const detail = e?.cause?.message || e?.cause || e?.message || String(e);
    console.error('[login] DB error:', detail, e);
    return NextResponse.json(
      { error: 'SERVER_ERROR', detail: String(detail) },
      { status: 500 }
    );
  }
}