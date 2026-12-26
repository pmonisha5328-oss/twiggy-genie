import { NextRequest, NextResponse } from 'next/server';
import { eq, or } from 'drizzle-orm';
import { db } from '@/db/index';
import { users, signupOtps } from '@/db/schema';

function normalizeIndianPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

async function sendRealOtpSms(fullPhone: string, otp: string) {
  const tenDigit = normalizeIndianPhone(fullPhone);
  const apiKey = process.env.FAST2SMS_API_KEY || process.env.SMS_API_KEY;

  // Optional Twilio support if configured
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_FROM;
  if (twilioSid && twilioToken && twilioFrom) {
    const to = fullPhone.startsWith('+') ? fullPhone : `+91${tenDigit}`;
    const body = new URLSearchParams({
      To: to,
      From: twilioFrom,
      Body: `Your Twiggy Genie OTP is ${otp}. Valid for 10 minutes.`,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    const data = await res.json();
    return { smsSent: res.ok, provider: 'twilio', detail: data };
  }

  if (!apiKey) {
    return { smsSent: false, provider: 'none', detail: 'FAST2SMS_API_KEY not set' };
  }

  // Fast2SMS OTP route
  const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      route: 'otp',
      variables_values: otp,
      numbers: tenDigit,
    }),
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = await res.text();
  }

  // Fallback to Quick SMS route if OTP route isn't enabled on the account
  if (!res.ok || (data && data.return === false)) {
    const qRes = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'q',
        message: `Your Twiggy Genie verification OTP is ${otp}. Valid for 10 minutes.`,
        language: 'english',
        flash: 0,
        numbers: tenDigit,
      }),
    });
    let qData: any = null;
    try {
      qData = await qRes.json();
    } catch {
      qData = await qRes.text();
    }
    return { smsSent: qRes.ok, provider: 'fast2sms-q', detail: qData };
  }

  return { smsSent: true, provider: 'fast2sms', detail: data };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, phone, email, city, address } = body ?? {};

    if (!name?.trim() || !phone?.trim() || !email?.trim() || !city?.trim()) {
      return NextResponse.json(
        { error: 'NAME_PHONE_EMAIL_CITY_REQUIRED' },
        { status: 400 }
      );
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

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await db.insert(signupOtps).values({
      name: name.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      city: city.trim(),
      address: (address || city || '').trim(),
      otp,
      verified: false,
      expiresAt,
    });

    const sms = await sendRealOtpSms(cleanPhone, otp);

    return NextResponse.json({
      ok: true,
      smsSent: sms.smsSent,
      provider: sms.provider,
      // Only return demoOtp when real SMS wasn't sent (so local testing still works)
      ...(sms.smsSent ? {} : { demoOtp: otp }),
      message: sms.smsSent
        ? `OTP sent to ${cleanPhone}`
        : `OTP could not be sent via SMS (${sms.provider}); use demoOtp for testing`,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: 'SERVER_ERROR', detail: e?.message ?? String(e) },
      { status: 500 }
    );
  }
}