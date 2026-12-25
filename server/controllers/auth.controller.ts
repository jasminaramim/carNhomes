import type { Request, Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { hashPassword, signSessionToken, verifyPassword } from '../localAuth.ts';
import { Collections, genId } from '../models/collections.ts';
import { consumeVerifiedOtp, issueOtp, verifyOtpCode } from '../models/otp.ts';
import {
  loginInputSchema,
  otpRequestSchema,
  otpVerifySchema,
  registerInputSchema,
  resetPasswordSchema,
} from '../models/schemas.ts';
import { ensureMongo } from '../utils/http.ts';

export async function login(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = loginInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const userDoc = await Collections.users(db).findOne({ email });
  if (!userDoc || typeof userDoc.passwordHash !== 'string') {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (userDoc.status === 'suspended') {
    res.status(403).json({ error: 'Account is suspended.' });
    return;
  }
  if (!verifyPassword(parsed.data.password, userDoc.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const role = userDoc.role === 'admin' || userDoc.role === 'seller' ? userDoc.role : 'customer';
  const uid = String(userDoc.uid);
  const displayName = String(userDoc.displayName || email.split('@')[0]);
  const token = signSessionToken({ uid, email, name: displayName, role });

  res.json({
    token,
    user: {
      uid,
      email,
      displayName,
      emailVerified: Boolean(userDoc.emailVerified ?? true),
      photoURL: String(userDoc.photoURL || ''),
      role,
    },
  });
}

export async function register(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = registerInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await Collections.users(db).findOne({ email });
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date();
  const uid = genId('usr');
  const displayName = parsed.data.name;

  // Require pre-verified signup OTP in MongoDB before creating account
  const otpRecord = await db.collection('otps').findOne({
    email,
    purpose: 'signup',
    verified: true,
  });
  if (!otpRecord || (typeof otpRecord.expiresAt === 'number' && Date.now() > otpRecord.expiresAt)) {
    res.status(400).json({ error: 'অনুগ্রহ করে আগে আপনার ইমেইল OTP দিয়ে যাচাই করুন।' });
    return;
  }

  await Collections.users(db).insertOne({
    uid,
    displayName,
    email,
    phone: '',
    address: '',
    city: 'Dhaka',
    businessName: '',
    photoURL: '',
    role: 'customer',
    status: 'active',
    emailVerified: true,
    passwordHash: hashPassword(parsed.data.password),
    createdAt: now,
    updatedAt: now,
  });

  await db.collection('otps').deleteOne({ email, purpose: 'signup' });

  await Collections.publicProfiles(db).updateOne(
    { uid },
    {
      $setOnInsert: {
        uid,
        displayName,
        businessName: '',
        location: 'Dhaka',
        photoURL: '',
        verifiedSeller: false,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  const token = signSessionToken({ uid, email, name: displayName, role: 'customer' });

  res.status(201).json({
    token,
    user: {
      uid,
      email,
      displayName,
      emailVerified: true,
      photoURL: '',
      role: 'customer',
    },
  });
}

export async function sendSignupOtp(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = otpRequestSchema.safeParse({ ...req.body, purpose: 'signup' });
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক ইমেইল ঠিকানা লিখুন।' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await Collections.users(db).findOne({ email });
  if (existing) {
    res.status(409).json({ error: 'এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট তৈরি আছে।' });
    return;
  }

  const otpResult = await issueOtp(db, email, 'signup');
  if (!otpResult.ok) {
    res.setHeader('Retry-After', String(otpResult.retryAfterSeconds));
    res.status(429).json({
      error: `অনুগ্রহ করে ${otpResult.retryAfterSeconds} সেকেন্ড পর আবার OTP পাঠান।`,
      retryAfterSeconds: otpResult.retryAfterSeconds,
    });
    return;
  }

  res.json({
    sent: true,
    message: 'আপনার ইমেইলে ৬ সংখ্যার OTP পাঠানো হয়েছে।',
    expiresInSeconds: otpResult.expiresInSeconds,
    resendCooldownSeconds: otpResult.resendCooldownSeconds,
    ...(otpResult.devOtp ? { devOtp: otpResult.devOtp } : {}),
  });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = otpRequestSchema.safeParse({ ...req.body, purpose: 'reset' });
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক ইমেইল ঠিকানা লিখুন।' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const userDoc = await Collections.users(db).findOne({ email });
  if (!userDoc) {
    // Avoid user enumeration by returning a generic response
    res.json({
      sent: true,
      message: 'যদি এই ইমেইল দিয়ে অ্যাকাউন্ট থাকে, তাহলে OTP পাঠানো হয়েছে।',
      expiresInSeconds: 300,
      resendCooldownSeconds: 60,
    });
    return;
  }

  const otpResult = await issueOtp(db, email, 'reset');
  if (!otpResult.ok) {
    res.setHeader('Retry-After', String(otpResult.retryAfterSeconds));
    res.status(429).json({
      error: `অনুগ্রহ করে ${otpResult.retryAfterSeconds} সেকেন্ড পর আবার OTP পাঠান।`,
      retryAfterSeconds: otpResult.retryAfterSeconds,
    });
    return;
  }

  res.json({
    sent: true,
    message: 'পাসওয়ার্ড রিসেট OTP পাঠানো হয়েছে।',
    expiresInSeconds: otpResult.expiresInSeconds,
    resendCooldownSeconds: otpResult.resendCooldownSeconds,
    ...(otpResult.devOtp ? { devOtp: otpResult.devOtp } : {}),
  });
}

export async function resendOtp(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = otpRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক ইমেইল ও OTP ধরন দিন।' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const userDoc = await Collections.users(db).findOne({ email });
  if (!userDoc && parsed.data.purpose === 'reset') {
    res.json({
      sent: true,
      message: 'যদি এই ইমেইল দিয়ে অ্যাকাউন্ট থাকে, তাহলে নতুন OTP পাঠানো হয়েছে।',
      expiresInSeconds: 300,
      resendCooldownSeconds: 60,
    });
    return;
  }
  if (userDoc && parsed.data.purpose === 'signup') {
    res.status(409).json({ error: 'এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট তৈরি আছে।' });
    return;
  }

  const otpResult = await issueOtp(db, email, parsed.data.purpose);
  if (!otpResult.ok) {
    res.setHeader('Retry-After', String(otpResult.retryAfterSeconds));
    res.status(429).json({
      error: `অনুগ্রহ করে ${otpResult.retryAfterSeconds} সেকেন্ড পর আবার OTP পাঠান।`,
      retryAfterSeconds: otpResult.retryAfterSeconds,
    });
    return;
  }

  res.json({
    sent: true,
    message: 'নতুন OTP পাঠানো হয়েছে।',
    expiresInSeconds: otpResult.expiresInSeconds,
    resendCooldownSeconds: otpResult.resendCooldownSeconds,
    ...(otpResult.devOtp ? { devOtp: otpResult.devOtp } : {}),
  });
}

export async function verifyOtp(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = otpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || '৬ সংখ্যার সঠিক OTP দিন।' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const result = await verifyOtpCode(db, email, parsed.data.purpose, parsed.data.otp);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  if (parsed.data.purpose === 'signup') {
    // If user already exists, mark verified; otherwise leave verified OTP record for /register to consume
    const existingUser = await Collections.users(db).findOne({ email });
    if (existingUser) {
      await Collections.users(db).updateOne(
        { email },
        { $set: { emailVerified: true, updatedAt: new Date() } }
      );
      await db.collection('otps').deleteOne({ email, purpose: 'signup' });
    }
  }

  res.json({ verified: true, message: 'OTP সফলভাবে যাচাই হয়েছে!' });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'সঠিক OTP ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const userDoc = await Collections.users(db).findOne({ email });
  if (!userDoc) {
    res.status(400).json({ error: 'OTP যাচাই ব্যর্থ হয়েছে।' });
    return;
  }

  const check = await consumeVerifiedOtp(db, email, 'reset', parsed.data.otp);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }

  await Collections.users(db).updateOne(
    { email },
    { $set: { passwordHash: hashPassword(parsed.data.newPassword), updatedAt: new Date() } }
  );

  res.json({ reset: true, message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে! এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।' });
}

export async function getCurrentSessionUser(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const userDoc = await Collections.users(db).findOne({ uid: req.authUser!.uid });
  const role =
    userDoc?.role === 'admin' || userDoc?.role === 'seller'
      ? userDoc.role
      : req.authUser!.isAdmin
        ? 'admin'
        : 'customer';

  res.json({
    user: {
      uid: req.authUser!.uid,
      email: req.authUser!.email,
      displayName: String(userDoc?.displayName || req.authUser!.name || req.authUser!.email.split('@')[0]),
      emailVerified: Boolean(userDoc?.emailVerified ?? req.authUser!.emailVerified),
      photoURL: String(userDoc?.photoURL || req.authUser!.picture || ''),
      role,
    },
  });
}
