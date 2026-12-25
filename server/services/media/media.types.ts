import { z } from 'zod';

export type ImageStorageProvider = 'imgbb' | 's3' | 'mongo';
export type VideoStorageProvider = 'youtube' | 's3';

export const ALLOWED_IMAGE_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const ALLOWED_VIDEO_MIME: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
};

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB

export const imageUploadPayloadSchema = z.object({
  filename: z.string().max(160).optional(),
  dataUrl: z.string().min(20).max(8_000_000),
});

export const videoUploadSessionSchema = z.object({
  title: z.string().trim().min(3, 'Video title must be at least 3 characters.').max(100),
  description: z.string().trim().max(2000).optional(),
  filename: z.string().trim().min(1).max(160),
  mimeType: z
    .string()
    .trim()
    .refine((m) => m.toLowerCase() in ALLOWED_VIDEO_MIME, 'Only MP4, WebM, MOV, or MKV videos are allowed.'),
  fileSize: z
    .number()
    .int()
    .positive()
    .max(MAX_VIDEO_BYTES, 'Video must be smaller than 500 MB.'),
  privacyStatus: z.enum(['public', 'unlisted', 'private']).default('unlisted'),
});

export interface ParsedImage {
  mimeType: string;
  ext: string;
  base64: string;
  buffer: Buffer;
  filename: string;
  safeId: string;
}

export interface ImageUploadResult {
  id: string;
  url: string;
  storage: ImageStorageProvider;
}

export interface VideoUploadSessionResult {
  provider: VideoStorageProvider;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  publicUrl?: string;
  expiresInSeconds: number;
}

export function sanitizeFilenameBase(raw?: string): string {
  return (
    (raw || 'file')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 40) || 'file'
  );
}

export function parseAndValidateImageDataUrl(dataUrl: string, filename?: string): ParsedImage {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Unsupported image format. Please provide a valid base64 image.');
  }
  const mimeType = match[1].toLowerCase();
  const ext = ALLOWED_IMAGE_MIME[mimeType];
  if (!ext) {
    throw new Error('Only JPG, PNG, WebP, or GIF images are allowed.');
  }
  const base64 = match[2];
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image must be smaller than 5 MB.');
  }
  const safeBase = sanitizeFilenameBase(filename);
  const safeId = `${safeBase}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  return {
    mimeType,
    ext,
    base64,
    buffer,
    filename: (filename || safeId).slice(0, 160),
    safeId,
  };
}
