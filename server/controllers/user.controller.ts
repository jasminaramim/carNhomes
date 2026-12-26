import type { Request, Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, safeId } from '../models/collections.ts';
import { consumeVerifiedOtp, issueOtp, issuePhoneOtp } from '../models/otp.ts';
import { ensureMongo } from '../utils/http.ts';

const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

export function normalizeBdPhone(raw: unknown): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (digits.startsWith('8801') && digits.length === 13) return digits.slice(2);
  return digits;
}

export async function getMe(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const uid = req.authUser!.uid;
  const existing = await Collections.users(db).findOne({ uid });
  if (existing) {
    res.json(cleanDoc(existing));
    return;
  }

  const now = new Date();
  const displayName = (req.authUser!.name || req.authUser!.email.split('@')[0] || 'Member').slice(0, 80);
  const doc = {
    uid,
    displayName,
    email: req.authUser!.email,
    photoURL: req.authUser!.picture || '',
    role: req.authUser!.isAdmin ? 'admin' : 'customer',
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };

  await Collections.users(db).insertOne(doc);
  await Collections.publicProfiles(db).updateOne(
    { uid },
    {
      $setOnInsert: {
        uid,
        displayName,
        photoURL: req.authUser!.picture || '',
        verifiedSeller: req.authUser!.isAdmin,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  res.json(cleanDoc(doc));
}

export async function updateMe(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const uid = req.authUser!.uid;
  const body = req.body as Record<string, unknown>;
  const rawPhoto = String(body.photoURL ?? '').trim();
  const safePhoto =
    rawPhoto.startsWith('/api/uploads/') || rawPhoto.startsWith('/uploads/') || /^https?:\/\//i.test(rawPhoto)
      ? rawPhoto.slice(0, 500)
      : '';

  const updates: Record<string, unknown> = {
    displayName: String(body.displayName || 'Member').trim().slice(0, 80),
    phone: String(body.phone || '').trim().slice(0, 32),
    address: String(body.address || '').trim().slice(0, 240),
    city: String(body.city || '').trim().slice(0, 64),
    businessName: String(body.businessName || '').trim().slice(0, 100),
    ...(body.photoURL !== undefined ? { photoURL: safePhoto } : {}),
    updatedAt: new Date(),
  };

  // Users cannot self-promote to seller; they must apply via POST /api/users/apply-seller
  await Collections.users(db).updateOne({ uid }, { $set: updates });
  await Collections.publicProfiles(db).updateOne(
    { uid },
    {
      $set: {
        displayName: updates.displayName,
        businessName: updates.businessName,
        location: updates.city,
        ...(body.photoURL !== undefined ? { photoURL: safePhoto } : {}),
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );

  res.json({ updated: true });
}

export async function listUsers(_req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const docs = await Collections.users(db).find({}).sort({ createdAt: -1 }).limit(150).toArray();
  res.json(docs.map(cleanDoc));
}

export async function applyForSeller(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const uid = req.authUser!.uid;
  const userDoc = await Collections.users(db).findOne({ uid });
  if (!userDoc) {
    res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
    return;
  }
  if (userDoc.role === 'seller' || userDoc.role === 'admin') {
    res.status(400).json({ error: 'আপনি ইতিমধ্যেই বিক্রেতা/অ্যাডমিন।' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const displayName = String(body.displayName || userDoc.displayName || '').trim().slice(0, 80);
  const sellerAge = Number(body.age);
  const businessName = String(body.businessName || '').trim().slice(0, 100);
  const phone = normalizeBdPhone(body.phone);
  const city = String(body.city || 'Dhaka').trim().slice(0, 64);
  const address = String(body.address || '').trim().slice(0, 240);
  const rawPhoto = String(body.photo || '').trim();
  const sellerPhoto =
    rawPhoto.startsWith('/api/uploads/') || rawPhoto.startsWith('/uploads/') || /^https?:\/\//i.test(rawPhoto)
      ? rawPhoto.slice(0, 500)
      : '';

  if (displayName.length < 2) {
    res.status(400).json({ error: 'পূর্ণ নাম লিখুন।' });
    return;
  }
  if (!Number.isFinite(sellerAge) || sellerAge < 18 || sellerAge > 100) {
    res.status(400).json({ error: 'সঠিক বয়স লিখুন (কমপক্ষে ১৮ বছর)।' });
    return;
  }
  if (businessName.length < 2) {
    res.status(400).json({ error: 'দোকান বা ব্যবসার নাম লিখুন।' });
    return;
  }
  if (!BD_PHONE_REGEX.test(phone)) {
    res.status(400).json({ error: 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।' });
    return;
  }
  const isEmailVerified = Boolean(userDoc.emailVerified || req.authUser?.emailVerified);
  if (!isEmailVerified) {
    res.status(400).json({ error: 'আবেদন জমা দেওয়ার আগে ইমেইল ভেরিফাই করা বাধ্যতামূলক।' });
    return;
  }
  const phoneVerificationEnabled = Boolean(process.env.SMS_PROVIDER?.trim() && process.env.SMS_API_KEY?.trim());
  if (phoneVerificationEnabled) {
    const isPhoneVerified = Boolean(userDoc.phoneVerified && normalizeBdPhone(userDoc.phone) === phone);
    if (!isPhoneVerified) {
      res.status(400).json({ error: 'আবেদন জমা দেওয়ার আগে মোবাইল নম্বর ভেরিফাই করা বাধ্যতামূলক।' });
      return;
    }
  }
  if (address.length < 5) {
    res.status(400).json({ error: 'পূর্ণ ঠিকানা লিখুন।' });
    return;
  }

  const now = new Date();
  await Collections.users(db).updateOne(
    { uid },
    {
      $set: {
        displayName,
        sellerAge: Math.floor(sellerAge),
        businessName,
        phone,
        city,
        address,
        ...(sellerPhoto ? { sellerPhoto } : {}),
        ...(req.authUser?.emailVerified ? { emailVerified: true } : {}),
        sellerApplicationStatus: 'pending',
        sellerAppliedAt: now,
        updatedAt: now,
      },
    }
  );
  await Collections.publicProfiles(db).updateOne(
    { uid },
    {
      $set: {
        displayName,
        businessName,
        location: city,
        ...(sellerPhoto ? { photoURL: sellerPhoto } : {}),
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  res.json({ applied: true, sellerApplicationStatus: 'pending' });
}

export async function sendSellerEmailOtp(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const uid = req.authUser!.uid;
  const userDoc = await Collections.users(db).findOne({ uid });
  if (!userDoc) {
    res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
    return;
  }

  const email = String(req.authUser!.email || userDoc.email || '').trim().toLowerCase();
  if (!email) {
    res.status(400).json({ error: 'ইমেইল ঠিকানা পাওয়া যায়নি।' });
    return;
  }

  // Auto-mark verified if already verified by Firebase/Google
  if (req.authUser!.emailVerified || userDoc.emailVerified) {
    await Collections.users(db).updateOne({ uid }, { $set: { emailVerified: true, updatedAt: new Date() } });
    res.json({ ok: true, alreadyVerified: true, emailVerified: true });
    return;
  }

  const result = await issueOtp(db, email, 'seller_email');
  if (!result.ok) {
    res.status(429).json({
      error: `অনুগ্রহ করে ${result.retryAfterSeconds} সেকেন্ড পর আবার OTP পাঠান।`,
      retryAfterSeconds: result.retryAfterSeconds,
    });
    return;
  }

  if (!result.mailSent && !result.devOtp) {
    res.status(500).json({ error: 'ইমেইলে OTP পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।' });
    return;
  }

  res.json({
    ok: true,
    mailSent: result.mailSent,
    expiresInSeconds: result.expiresInSeconds,
    resendCooldownSeconds: result.resendCooldownSeconds,
    ...(result.devOtp ? { devOtp: result.devOtp } : {}),
  });
}

export async function verifySellerEmailOtp(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const uid = req.authUser!.uid;
  const userDoc = await Collections.users(db).findOne({ uid });
  if (!userDoc) {
    res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
    return;
  }

  const email = String(req.authUser!.email || userDoc.email || '').trim().toLowerCase();
  const code = String((req.body as Record<string, unknown>)?.code || '').trim();
  if (!/^\d{6}$/.test(code)) {
    res.status(400).json({ error: '৬ সংখ্যার OTP কোড দিন।' });
    return;
  }

  const check = await consumeVerifiedOtp(db, email, 'seller_email', code);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  await Collections.users(db).updateOne(
    { uid },
    { $set: { emailVerified: true, emailVerifiedAt: new Date(), updatedAt: new Date() } }
  );
  res.json({ ok: true, emailVerified: true });
}

export async function sendSellerPhoneOtp(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const uid = req.authUser!.uid;
  const userDoc = await Collections.users(db).findOne({ uid });
  if (!userDoc) {
    res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
    return;
  }

  const phone = normalizeBdPhone((req.body as Record<string, unknown>)?.phone);
  if (!BD_PHONE_REGEX.test(phone)) {
    res.status(400).json({ error: 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।' });
    return;
  }

  const result = await issuePhoneOtp(db, phone, 'seller_phone');
  if (!result.ok) {
    res.status(429).json({
      error: `অনুগ্রহ করে ${result.retryAfterSeconds} সেকেন্ড পর আবার OTP পাঠান।`,
      retryAfterSeconds: result.retryAfterSeconds,
    });
    return;
  }

  res.json({
    ok: true,
    phone,
    smsSent: result.smsSent,
    ...(result.smsError ? { smsError: result.smsError } : {}),
    expiresInSeconds: result.expiresInSeconds,
    resendCooldownSeconds: result.resendCooldownSeconds,
    ...(result.devOtp ? { devOtp: result.devOtp } : {}),
  });
}

export async function verifySellerPhoneOtp(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const uid = req.authUser!.uid;
  const userDoc = await Collections.users(db).findOne({ uid });
  if (!userDoc) {
    res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const phone = normalizeBdPhone(body.phone);
  const code = String(body.code || '').trim();
  if (!BD_PHONE_REGEX.test(phone)) {
    res.status(400).json({ error: 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন।' });
    return;
  }
  if (!/^\d{6}$/.test(code)) {
    res.status(400).json({ error: '৬ সংখ্যার OTP কোড দিন।' });
    return;
  }

  const check = await consumeVerifiedOtp(db, `phone:${phone}`, 'seller_phone', code);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  await Collections.users(db).updateOne(
    { uid },
    {
      $set: {
        phone,
        phoneVerified: true,
        phoneVerifiedAt: new Date(),
        updatedAt: new Date(),
      },
    }
  );
  res.json({ ok: true, phone, phoneVerified: true });
}

export async function updateUser(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const uid = safeId(req.params.uid);
  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (body.status === 'active' || body.status === 'suspended') updates.status = body.status;
  if (body.role === 'customer' || body.role === 'seller' || body.role === 'admin') updates.role = body.role;
  if (
    body.sellerApplicationStatus === 'none' ||
    body.sellerApplicationStatus === 'pending' ||
    body.sellerApplicationStatus === 'approved' ||
    body.sellerApplicationStatus === 'rejected'
  ) {
    updates.sellerApplicationStatus = body.sellerApplicationStatus;
  }

  await Collections.users(db).updateOne({ uid }, { $set: updates });
  if (typeof body.verifiedSeller === 'boolean') {
    await Collections.publicProfiles(db).updateOne(
      { uid },
      { $set: { verifiedSeller: body.verifiedSeller, updatedAt: new Date() } }
    );
  }
  res.json({ updated: true });
}

export async function listPublicProfiles(_req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const docs = await Collections.publicProfiles(db).find({}).limit(150).toArray();
  const map: Record<string, unknown> = {};
  for (const d of docs) {
    map[String(d.uid)] = cleanDoc(d);
  }
  res.json(map);
}
