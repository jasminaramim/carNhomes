import type { Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, genId, safeId } from '../models/collections.ts';
import { ensureMongo } from '../utils/http.ts';

export async function listInquiries(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const filter = req.query.all === 'true' && req.authUser?.isAdmin ? {} : { recipientId: req.authUser!.uid };
  const docs = await Collections.inquiries(db).find(filter).sort({ createdAt: -1 }).limit(150).toArray();
  res.json(docs.map(cleanDoc));
}

export async function createInquiry(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const body = req.body as Record<string, unknown>;
  const name = String(body.name || '').trim().slice(0, 80);
  const message = String(body.message || '').trim().slice(0, 1000);
  if (name.length < 2 || message.length < 5) {
    res.status(400).json({ error: 'Name and message are required.' });
    return;
  }

  const id = genId('inq');
  const doc = {
    id,
    senderId: req.authUser?.uid,
    recipientId: safeId(body.recipientId || 'admin') || 'admin',
    listingId: body.listingId ? safeId(body.listingId) : undefined,
    listingTitle: body.listingTitle ? String(body.listingTitle).slice(0, 120) : undefined,
    name,
    phone: String(body.phone || '').trim().slice(0, 24),
    email: String(body.email || '').trim().slice(0, 160),
    message,
    status: 'new',
    createdAt: new Date(),
  };

  await Collections.inquiries(db).insertOne(doc);
  res.status(201).json(doc);
}

export async function updateInquiry(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.inquiries(db).findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && existing.recipientId !== req.authUser?.uid) {
    res.status(403).json({ error: 'Not authorized.' });
    return;
  }

  const status = String((req.body as Record<string, unknown>).status || '');
  if (!['new', 'read', 'resolved'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }

  await Collections.inquiries(db).updateOne({ id }, { $set: { status } });
  res.json({ updated: true });
}
