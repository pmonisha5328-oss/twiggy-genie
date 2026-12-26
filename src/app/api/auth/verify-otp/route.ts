import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/index';
import { signupOtps } from '@/db/schema';

export async function POST(req: NextRequest) {
  try {
    const { phone, otp } = await req.json();
    if (!phone || !otp) {
      return NextResponse.json({ error: 'PHONE_OTP_REQUIRED' }, { status: 400 });
    }

    const cleanPhone = String(phone).trim();
    const cleanOtp = String(otp).trim();

    const rows = await db
      .select()
      .from(signupOtps)
      .where(eq(signupOtps.phone, cleanPhone))
      .orderBy(desc(signupOtps.createdAt))
      .limit(1);

    const record = rows[0];
    if (!record) return NextResponse.json({ error: 'OTP_NOT_FOUND' }, { status: 404 });
    if (record.otp !== cleanOtp) return NextResponse.json({ error: 'INVALID_OTP' }, { status: 400 });
    if (new Date(record.expiresAt).getTime() <= Date.now()) {
      return NextResponse.json({ error: 'OTP_EXPIRED' }, { status: 400 });
    }

    await db.update(signupOtps).set({ verified: true }).where(eq(signupOtps.id, record.id));

    return NextResponse.json({
      ok: true,
      verified: true,
      name: record.name,
      email: record.email,
      city: record.city,
      address: record.address,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'SERVER_ERROR', detail: e?.message ?? String(e) },
      { status: 500 }
    );
  }
}