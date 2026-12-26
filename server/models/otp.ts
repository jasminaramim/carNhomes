import crypto from 'crypto';
import type { Db } from 'mongodb';
import { env } from '../config/env.ts';
import { sendOtpEmail } from '../services/mail.service.ts';
import { sendOtpSms } from '../services/sms.service.ts';

export type OtpPurpose = 'signup' | 'reset' | 'seller_email' | 'seller_phone';

export const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes expiry
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds cooldown
export const OTP_MAX_ATTEMPTS = 5;

function hashOtp(email: string, purpose: OtpPurpose, code: string): string {
  return crypto
    .createHash('sha256')
    .update(`${email.toLowerCase()}:${purpose}:${code}`)
    .digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, 'hex');
    const bb = Buffer.from(b, 'hex');
    return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

export async function issueOtp(
  db: Db,
  rawEmail: string,
  purpose: OtpPurpose
): Promise<
  | {
      ok: true;
      mailSent: boolean;
      mailError?: string;
      expiresInSeconds: number;
      resendCooldownSeconds: number;
      devOtp?: string;
    }
  | { ok: false; retryAfterSeconds: number }
> {
  const email = rawEmail.trim().toLowerCase();
  const now = Date.now();
  const col = db.collection('otps');

  const existing = await col.findOne({ email, purpose });
  if (existing && typeof existing.lastSentAt === 'number') {
    const elapsed = now - existing.lastSentAt;
    if (elapsed < OTP_RESEND_COOLDOWN_MS) {
      return {
        ok: false,
        retryAfterSeconds: Math.max(1, Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000)),
      };
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtp(email, purpose, code);

  await col.updateOne(
    { email, purpose },
    {
      $set: {
        email,
        purpose,
        codeHash,
        attempts: 0,
        verified: false,
        lastSentAt: now,
        expiresAt: now + OTP_TTL_MS,
        updatedAt: new Date(now),
      },
      $setOnInsert: { createdAt: new Date(now) },
    },
    { upsert: true }
  );

  // Send real OTP email via Gmail SMTP (Nodemailer)
  const mailResult = await sendOtpEmail(email, code, purpose);
  if (mailResult.sent) {
    console.log(`[OTP:${purpose}] Email sent successfully to ${email}`);
  } else {
    console.error(`[OTP:${purpose}] Failed to send email to ${email}: ${mailResult.error || 'unknown error'}`);
    if (!env.isProd) {
      console.log(`[OTP:${purpose}] Dev fallback OTP for ${email} => ${code} (valid 5 min)`);
    }
  }

  // Only return devOtp in local development if email could not be sent
  return {
    ok: true,
    mailSent: mailResult.sent,
    ...(mailResult.error ? { mailError: mailResult.error } : {}),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    resendCooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    ...(!env.isProd && !mailResult.sent ? { devOtp: code } : {}),
  };
}

export async function verifyOtpCode(
  db: Db,
  rawEmail: string,
  purpose: OtpPurpose,
  rawCode: string
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.trim();
  const col = db.collection('otps');

  const record = await col.findOne({ email, purpose });
  if (!record) {
    return { ok: false, status: 400, error: 'OTP পাওয়া যায়নি। অনুগ্রহ করে নতুন কোড পাঠান।' };
  }

  if (typeof record.expiresAt !== 'number' || Date.now() > record.expiresAt) {
    await col.deleteOne({ email, purpose });
    return { ok: false, status: 400, error: 'OTP-এর মেয়াদ শেষ হয়ে গেছে। নতুন OTP পাঠান।' };
  }

  const attempts = Number(record.attempts) || 0;
  if (attempts >= OTP_MAX_ATTEMPTS) {
    await col.deleteOne({ email, purpose });
    return { ok: false, status: 429, error: 'অনেকবার ভুল OTP দেওয়া হয়েছে। নতুন OTP পাঠান।' };
  }

  const expectedHash = String(record.codeHash || '');
  const providedHash = hashOtp(email, purpose, code);

  if (!timingSafeHexEqual(expectedHash, providedHash)) {
    const nextAttempts = attempts + 1;
    await col.updateOne({ email, purpose }, { $set: { attempts: nextAttempts, updatedAt: new Date() } });
    const left = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
    return {
      ok: false,
      status: 400,
      error: left > 0 ? `ভুল OTP। আরও ${left} বার চেষ্টা করতে পারবেন।` : 'অনেকবার ভুল OTP দেওয়া হয়েছে। নতুন OTP পাঠান।',
    };
  }

  await col.updateOne(
    { email, purpose },
    { $set: { verified: true, verifiedAt: new Date(), updatedAt: new Date() } }
  );
  return { ok: true };
}

export async function issuePhoneOtp(
  db: Db,
  rawPhone: string,
  purpose: OtpPurpose = 'seller_phone'
): Promise<
  | {
      ok: true;
      smsSent: boolean;
      smsError?: string;
      expiresInSeconds: number;
      resendCooldownSeconds: number;
      devOtp?: string;
    }
  | { ok: false; retryAfterSeconds: number }
> {
  const key = `phone:${rawPhone.trim()}`;
  const now = Date.now();
  const col = db.collection('otps');

  const existing = await col.findOne({ email: key, purpose });
  if (existing && typeof existing.lastSentAt === 'number') {
    const elapsed = now - existing.lastSentAt;
    if (elapsed < OTP_RESEND_COOLDOWN_MS) {
      return {
        ok: false,
        retryAfterSeconds: Math.max(1, Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000)),
      };
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtp(key, purpose, code);

  await col.updateOne(
    { email: key, purpose },
    {
      $set: {
        email: key,
        purpose,
        codeHash,
        attempts: 0,
        verified: false,
        lastSentAt: now,
        expiresAt: now + OTP_TTL_MS,
        updatedAt: new Date(now),
      },
      $setOnInsert: { createdAt: new Date(now) },
    },
    { upsert: true }
  );

  const smsResult = await sendOtpSms(rawPhone.trim(), code);
  if (smsResult.sent) {
    console.log(`[OTP:${purpose}] SMS sent successfully to ${rawPhone.trim()} via ${smsResult.provider}`);
  } else {
    console.warn(`[OTP:${purpose}] SMS not sent to ${rawPhone.trim()}: ${smsResult.error || 'unknown'}`);
    if (!env.isProd) {
      console.log(`[OTP:${purpose}] Dev fallback OTP for ${rawPhone.trim()} => ${code} (valid 5 min)`);
    }
  }

  return {
    ok: true,
    smsSent: smsResult.sent,
    ...(smsResult.error ? { smsError: smsResult.error } : {}),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    resendCooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    ...(!env.isProd && !smsResult.sent ? { devOtp: code } : {}),
  };
}

export async function consumeVerifiedOtp(
  db: Db,
  rawEmail: string,
  purpose: OtpPurpose,
  rawCode: string
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.trim();
  const check = await verifyOtpCode(db, email, purpose, code);
  if (!check.ok) return check;
  await db.collection('otps').deleteOne({ email, purpose });
  return { ok: true };
}
