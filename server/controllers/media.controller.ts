import crypto from 'crypto';
import type { Request, Response } from 'express';
import { imageUploadService } from '../services/media/imageUpload.service.ts';
import { videoUploadService } from '../services/media/videoUpload.service.ts';
import { videoUploadSessionSchema } from '../services/media/media.types.ts';
import { ensureMongo } from '../utils/http.ts';

export async function getMediaStatus(_req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const [image, video] = await Promise.all([
    Promise.resolve(imageUploadService.getStatus()),
    videoUploadService.getStatus(db),
  ]);

  res.json({ image, video });
}

export async function connectYouTube(_req: Request, res: Response): Promise<void> {
  try {
    const state = crypto.randomBytes(16).toString('hex');
    const authUrl = videoUploadService.getYouTubeAuthUrl(state);
    res.json({ authUrl, state });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'YouTube OAuth is not configured.' });
  }
}

export async function handleYouTubeCallback(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

  if (oauthError) {
    res.redirect(`/admin?yt=error&reason=${encodeURIComponent(oauthError)}`);
    return;
  }
  if (!code) {
    res.redirect('/admin?yt=error&reason=missing_code');
    return;
  }

  try {
    await videoUploadService.handleYouTubeCallback(db, code);
    res.redirect('/admin?yt=connected');
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'oauth_failed';
    res.redirect(`/admin?yt=error&reason=${encodeURIComponent(msg.slice(0, 120))}`);
  }
}

export async function disconnectYouTube(_req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  await videoUploadService.disconnectYouTube(db);
  res.json({ disconnected: true });
}

export async function createVideoUploadSession(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = videoUploadSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video upload payload.' });
    return;
  }

  try {
    const origin =
      typeof req.headers.origin === 'string' && req.headers.origin.trim()
        ? req.headers.origin.trim()
        : undefined;
    const session = await videoUploadService.createUploadSession(db, {
      title: parsed.data.title,
      description: parsed.data.description,
      filename: parsed.data.filename,
      mimeType: parsed.data.mimeType,
      fileSize: parsed.data.fileSize,
      privacyStatus: parsed.data.privacyStatus,
      origin,
    });
    res.status(201).json(session);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to initialize video upload.' });
  }
}
