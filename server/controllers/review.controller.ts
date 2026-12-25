import type { Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, genId, safeId, sanitizeImageList } from '../models/collections.ts';
import { ensureMongo } from '../utils/http.ts';

export async function listReviews(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const filter = req.query.all === 'true' && req.authUser?.isAdmin ? {} : { status: 'published' };
  const docs = await Collections.reviews(db).find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  res.json(docs.map(cleanDoc));
}

export async function createReview(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const body = req.body as Record<string, unknown>;
  const id = genId('rev');
  const photoRaw = String(body.photoUrl || '').trim();
  const safePhoto = sanitizeImageList(photoRaw ? [photoRaw] : [], 1)[0] || '';

  const doc = {
    id,
    userId: req.authUser!.uid,
    authorName: String(body.authorName || req.authUser?.name || 'Member').trim().slice(0, 80),
    rating: Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5))),
    itemContext: String(body.itemContext || '').trim().slice(0, 100),
    location: String(body.location || '').trim().slice(0, 80),
    comment: String(body.comment || '').trim().slice(0, 600),
    photoUrl: safePhoto,
    authorPhoto: String(req.authUser?.picture || '').trim().slice(0, 500),
    verified: false,
    status: 'published',
    createdAt: new Date(),
  };

  if (doc.comment.length < 10) {
    res.status(400).json({ error: 'Comment must be at least 10 characters.' });
    return;
  }

  await Collections.reviews(db).insertOne(doc);
  res.status(201).json(doc);
}

export async function updateReview(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.reviews(db).findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }

  const isAdmin = Boolean(req.authUser?.isAdmin);
  const isOwner = existing.userId === req.authUser?.uid;
  if (!isAdmin && !isOwner) {
    res.status(403).json({ error: 'Not authorized to update this review.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = {};
  if (isAdmin) {
    if (body.status === 'published' || body.status === 'hidden') updates.status = body.status;
    if (typeof body.verified === 'boolean') updates.verified = body.verified;
  }
  if (body.authorName !== undefined) updates.authorName = String(body.authorName).trim().slice(0, 80);
  if (body.rating !== undefined) updates.rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)));
  if (body.itemContext !== undefined) updates.itemContext = String(body.itemContext).trim().slice(0, 100);
  if (body.location !== undefined) updates.location = String(body.location).trim().slice(0, 80);
  if (body.comment !== undefined) {
    const c = String(body.comment).trim().slice(0, 600);
    if (c.length < 10) {
      res.status(400).json({ error: 'Comment must be at least 10 characters.' });
      return;
    }
    updates.comment = c;
  }
  if (body.photoUrl !== undefined) {
    const photoRaw = String(body.photoUrl || '').trim();
    updates.photoUrl = sanitizeImageList(photoRaw ? [photoRaw] : [], 1)[0] || '';
  }

  await Collections.reviews(db).updateOne({ id }, { $set: updates });
  res.json({ updated: true });
}

export async function deleteReview(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.reviews(db).findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && existing.userId !== req.authUser?.uid) {
    res.status(403).json({ error: 'Not authorized to delete this review.' });
    return;
  }

  await Collections.reviews(db).deleteOne({ id });
  res.json({ deleted: true });
}
