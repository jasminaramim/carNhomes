import type { Request, Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, safeId } from '../models/collections.ts';
import { ensureMongo } from '../utils/http.ts';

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
  const phone = String(body.phone || '').trim().slice(0, 32);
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
  if (phone.length < 7) {
    res.status(400).json({ error: 'সঠিক মোবাইল নম্বর লিখুন।' });
    return;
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
