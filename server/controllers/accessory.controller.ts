import type { Request, Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, genId, safeId, sanitizeImageList } from '../models/collections.ts';
import { accessoryInputSchema } from '../models/schemas.ts';
import { ensureMongo } from '../utils/http.ts';

export async function listAccessories(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  let filter: Record<string, unknown> = { active: true };
  if (req.query.all === 'true' && req.authUser?.isAdmin) {
    filter = {};
  } else if (req.query.mine === 'true' && req.authUser) {
    filter = { ownerId: req.authUser.uid };
  }

  const docs = await Collections.accessories(db).find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  res.json(docs.map(cleanDoc));
}

export async function getAccessory(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const doc = await Collections.accessories(db).findOne({ id });
  if (!doc) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  res.json(cleanDoc(doc));
}

export async function createAccessory(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = accessoryInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid accessory payload.' });
    return;
  }

  const now = new Date();
  const id = genId('acc');
  const isAdmin = Boolean(req.authUser?.isAdmin);
  const autoApprove = isAdmin && req.body?.autoApprove === true;

  const doc = {
    id,
    ownerId: req.authUser!.uid,
    sellerName: req.authUser?.name || 'Seller',
    ...parsed.data,
    active: autoApprove ? parsed.data.active : false,
    approvalStatus: autoApprove ? 'approved' : 'pending',
    images: sanitizeImageList(parsed.data.images, 6),
    rating: parsed.data.rating ?? 4.7,
    createdAt: now,
    updatedAt: now,
  };

  await Collections.accessories(db).insertOne(doc);
  res.status(201).json(cleanDoc(doc));
}

export async function updateAccessory(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.accessories(db).findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const isAdmin = Boolean(req.authUser?.isAdmin);
  if (!isAdmin && existing.ownerId !== req.authUser?.uid) {
    res.status(403).json({ error: 'You can only edit your own accessories.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = { updatedAt: new Date() };

  if (typeof body.title === 'string' && body.title.trim().length >= 3) updates.title = body.title.trim().slice(0, 120);
  if (typeof body.category === 'string' && body.category.trim().length >= 2) updates.category = body.category.trim().slice(0, 64);
  if (typeof body.brand === 'string') updates.brand = body.brand.trim().slice(0, 64);
  if (typeof body.sku === 'string' && body.sku.trim().length >= 2) updates.sku = body.sku.trim().slice(0, 40);
  if (typeof body.description === 'string' && body.description.trim().length >= 5) updates.description = body.description.trim().slice(0, 1500);
  if (typeof body.price === 'number' && Number.isFinite(body.price) && body.price >= 0) updates.price = body.price;
  if (
    body.compareAtPrice === null ||
    (typeof body.compareAtPrice === 'number' && Number.isFinite(body.compareAtPrice) && body.compareAtPrice >= 0)
  ) {
    updates.compareAtPrice = body.compareAtPrice ?? undefined;
  }
  if (typeof body.stock === 'number' && Number.isFinite(body.stock) && body.stock >= 0) {
    updates.stock = Math.floor(body.stock);
  }
  if (Array.isArray(body.images)) updates.images = sanitizeImageList(body.images, 6);

  if (isAdmin) {
    if (typeof body.active === 'boolean') updates.active = body.active;
    if (typeof body.featured === 'boolean') updates.featured = body.featured;
    if (body.active === true) updates.approvalStatus = 'approved';
  }

  await Collections.accessories(db).updateOne({ id }, { $set: updates });
  const updated = await Collections.accessories(db).findOne({ id });
  res.json(cleanDoc(updated));
}

export async function deleteAccessory(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.accessories(db).findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && existing.ownerId !== req.authUser?.uid) {
    res.status(403).json({ error: 'You can only delete your own accessories.' });
    return;
  }

  await Collections.accessories(db).deleteOne({ id });
  res.json({ deleted: true });
}
