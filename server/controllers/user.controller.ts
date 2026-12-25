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
  const updates: Record<string, unknown> = {
    displayName: String(body.displayName || 'Member').trim().slice(0, 80),
    phone: String(body.phone || '').trim().slice(0, 32),
    address: String(body.address || '').trim().slice(0, 240),
    city: String(body.city || '').trim().slice(0, 64),
    businessName: String(body.businessName || '').trim().slice(0, 100),
    updatedAt: new Date(),
  };

  if (!req.authUser!.isAdmin && (body.role === 'customer' || body.role === 'seller')) {
    updates.role = body.role;
  }

  await Collections.users(db).updateOne({ uid }, { $set: updates });
  await Collections.publicProfiles(db).updateOne(
    { uid },
    {
      $set: {
        displayName: updates.displayName,
        businessName: updates.businessName,
        location: updates.city,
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

  const docs = await Collections.users(db).find({}).limit(150).toArray();
  res.json(docs.map(cleanDoc));
}

export async function updateUser(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const uid = safeId(req.params.uid);
  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (body.status === 'active' || body.status === 'suspended') updates.status = body.status;
  if (body.role === 'customer' || body.role === 'seller' || body.role === 'admin') updates.role = body.role;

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
