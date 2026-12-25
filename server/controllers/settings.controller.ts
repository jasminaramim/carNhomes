import type { Request, Response } from 'express';
import { Collections, cleanDoc } from '../models/collections.ts';
import { DEFAULT_OFFICE_ADDRESS } from '../seedData.ts';
import { ensureMongo } from '../utils/http.ts';

export async function getSettings(_req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const doc = await Collections.settings(db).findOne({ id: 'marketplace' });
  res.json(
    cleanDoc(doc) || {
      id: 'marketplace',
      officeAddress: DEFAULT_OFFICE_ADDRESS,
      whatsappNumber: '',
      contactEmail: '',
      contactPhone: '',
      bkashNumber: '',
      nagadNumber: '',
      rocketNumber: '',
    }
  );
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const body = req.body as Record<string, unknown>;
  const payload = {
    id: 'marketplace',
    officeAddress: String(body.officeAddress || DEFAULT_OFFICE_ADDRESS).trim().slice(0, 240),
    whatsappNumber: String(body.whatsappNumber || '').trim().slice(0, 24),
    contactEmail: String(body.contactEmail || '').trim().slice(0, 160),
    contactPhone: String(body.contactPhone || '').trim().slice(0, 24),
    bkashNumber: String(body.bkashNumber || '').trim().slice(0, 24),
    nagadNumber: String(body.nagadNumber || '').trim().slice(0, 24),
    rocketNumber: String(body.rocketNumber || '').trim().slice(0, 24),
    facebookUrl: String(body.facebookUrl || '').trim().slice(0, 240),
    instagramUrl: String(body.instagramUrl || '').trim().slice(0, 240),
    youtubeUrl: String(body.youtubeUrl || '').trim().slice(0, 240),
    linkedinUrl: String(body.linkedinUrl || '').trim().slice(0, 240),
    tiktokUrl: String(body.tiktokUrl || '').trim().slice(0, 240),
    heroAnnouncement: String(body.heroAnnouncement || '').trim().slice(0, 160),
    updatedAt: new Date(),
  };

  await Collections.settings(db).updateOne({ id: 'marketplace' }, { $set: payload }, { upsert: true });
  res.json(payload);
}
