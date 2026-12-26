import type { Request, Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, genId, safeId, sanitizeImageList } from '../models/collections.ts';
import { videoInputSchema } from '../models/schemas.ts';
import { videoUploadService } from '../services/media/videoUpload.service.ts';
import { ensureMongo } from '../utils/http.ts';

const DEFAULT_THUMB = '/src/assets/images/hero_carnhomes_banner_1797679998438.jpg';

function normalizeVideoUrl(raw?: string): string {
  return raw && /^https?:\/\//i.test(raw.trim()) ? raw.trim().slice(0, 500) : '';
}

export async function listVideos(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const includeInactive = req.query.all === 'true' && Boolean(req.authUser?.isAdmin);
  const filter: Record<string, unknown> = includeInactive ? {} : { active: true };
  if (
    typeof req.query.category === 'string' &&
    ['cars', 'bikes', 'properties', 'accessories'].includes(req.query.category)
  ) {
    filter.category = req.query.category;
  }

  const docs = await Collections.videos(db)
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  res.json(docs.map(cleanDoc));
}

export async function createVideo(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = videoInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video data.' });
    return;
  }

  const cleanVideoUrl = normalizeVideoUrl(parsed.data.videoUrl);
  if (!cleanVideoUrl) {
    res.status(400).json({ error: 'ভিডিও সংরক্ষণ করতে একটি সঠিক YouTube বা ভিডিও লিংক দেওয়া বাধ্যতামূলক।' });
    return;
  }

  const id = parsed.data.id ? safeId(parsed.data.id) : genId('vid');
  const now = new Date();
  const payload = {
    id,
    category: parsed.data.category,
    title: parsed.data.title,
    summary: parsed.data.summary,
    videoUrl: cleanVideoUrl,
    thumbnail: sanitizeImageList([parsed.data.thumbnail], 1)[0] || DEFAULT_THUMB,
    duration: (parsed.data.duration || '').trim().slice(0, 24),
    viewsLabel: (parsed.data.viewsLabel || '').trim().slice(0, 40),
    highlights: (parsed.data.highlights || []).map((h) => h.trim()).filter(Boolean).slice(0, 6),
    featured: parsed.data.featured,
    active: parsed.data.active,
    updatedAt: now,
  };

  await Collections.videos(db).updateOne(
    { id },
    { $set: payload, $setOnInsert: { createdAt: now } },
    { upsert: true }
  );
  res.status(201).json(payload);
}

export async function updateVideo(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const parsed = videoInputSchema.safeParse({ ...req.body, id });
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video data.' });
    return;
  }

  const cleanVideoUrl = normalizeVideoUrl(parsed.data.videoUrl);
  if (!cleanVideoUrl) {
    res.status(400).json({ error: 'ভিডিও আপডেট করতে একটি সঠিক YouTube বা ভিডিও লিংক দেওয়া বাধ্যতামূলক।' });
    return;
  }

  await Collections.videos(db).updateOne(
    { id },
    {
      $set: {
        category: parsed.data.category,
        title: parsed.data.title,
        summary: parsed.data.summary,
        videoUrl: cleanVideoUrl,
        thumbnail: sanitizeImageList([parsed.data.thumbnail], 1)[0] || DEFAULT_THUMB,
        duration: (parsed.data.duration || '').trim().slice(0, 24),
        viewsLabel: (parsed.data.viewsLabel || '').trim().slice(0, 40),
        highlights: (parsed.data.highlights || []).map((h) => h.trim()).filter(Boolean).slice(0, 6),
        featured: parsed.data.featured,
        active: parsed.data.active,
        updatedAt: new Date(),
      },
    }
  );
  res.json({ updated: true });
}

export async function deleteVideo(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.videos(db).findOne({ id });
  let youtubeDeleted = false;
  let youtubeError: string | undefined;

  const shouldDeleteYt = req.query.deleteFromYoutube === 'true';
  if (shouldDeleteYt && existing && typeof existing.videoUrl === 'string' && existing.videoUrl) {
    const ytRes = await videoUploadService.deleteYouTubeVideo(db, existing.videoUrl);
    youtubeDeleted = ytRes.deleted;
    youtubeError = ytRes.error;
  }

  await Collections.videos(db).deleteOne({ id });
  res.json({ deleted: true, youtubeDeleted, ...(youtubeError ? { youtubeError } : {}) });
}
