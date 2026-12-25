import type { Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, safeId } from '../models/collections.ts';
import { ensureMongo } from '../utils/http.ts';

export async function listWishlists(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const docs = await Collections.wishlists(db).find({ userId: req.authUser!.uid }).limit(100).toArray();
  res.json(docs.map(cleanDoc));
}

export async function addWishlist(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const body = req.body as Record<string, unknown>;
  const itemId = safeId(body.itemId);
  const itemType = body.itemType === 'accessory' ? 'accessory' : 'listing';
  const id = `${req.authUser!.uid}_${itemId}`.slice(0, 128);

  const doc = {
    id,
    userId: req.authUser!.uid,
    itemId,
    itemType,
    title: String(body.title || '').slice(0, 120),
    price: Number(body.price) || 0,
    image: String(body.image || '').slice(0, 500),
    location: String(body.location || '').slice(0, 100),
    createdAt: new Date(),
  };

  await Collections.wishlists(db).updateOne({ id }, { $set: doc }, { upsert: true });
  res.status(201).json(doc);
}

export async function removeWishlist(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.wishlists(db).findOne({ id });
  if (existing && (req.authUser?.isAdmin || existing.userId === req.authUser?.uid)) {
    await Collections.wishlists(db).deleteOne({ id });
  }
  res.json({ deleted: true });
}
