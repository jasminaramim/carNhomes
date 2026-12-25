import type { Request, Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections } from '../models/collections.ts';
import { imageUploadService } from '../services/media/imageUpload.service.ts';
import { imageUploadPayloadSchema } from '../services/media/media.types.ts';
import { ensureMongo } from '../utils/http.ts';

export async function uploadImage(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = imageUploadPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid image payload.' });
    return;
  }

  try {
    const result = await imageUploadService.upload(
      db,
      parsed.data.dataUrl,
      parsed.data.filename,
      req.authUser?.uid || 'unknown'
    );
    res.status(201).json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Image upload failed.';
    res.status(400).json({ error: message });
  }
}

export async function getUploadById(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = String(req.params.id || '').trim();
  if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) {
    res.status(400).json({ error: 'Invalid upload id.' });
    return;
  }

  const doc = await Collections.uploads(db).findOne({ id });
  if (!doc || !doc.data) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }

  const mime = typeof doc.mimeType === 'string' ? doc.mimeType : 'application/octet-stream';
  const bytes = Buffer.isBuffer(doc.data)
    ? doc.data
    : doc.data.buffer
      ? Buffer.from(doc.data.buffer)
      : Buffer.from(doc.data as Uint8Array);

  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(bytes);
}
