import { z } from 'zod';

export type ImageStorageProvider = 'imgbb' | 's3' | 'mongo';
export type VideoStorageProvider = 'youtube' | 's3';

export const ALLOWED_IMAGE_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/pjpeg': 'jpg',
  'image/jfif': 'jpg',
  'image/png': 'png',
  'image/x-png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/heic-sequence': 'heic',
  'image/heif-sequence': 'heif',
  'image/bmp': 'bmp',
  'image/x-ms-bmp': 'bmp',
  'image/tiff': 'tif',
  'image/x-tiff': 'tif',
};

export const EXTENSION_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  pjpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  heic: 'image/heic',
  heif: 'image/heif',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
};

export const ALLOWED_VIDEO_MIME: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
};

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB

export const imageUploadPayloadSchema = z.object({
  filename: z.string().max(160).optional(),
  dataUrl: z.string().min(20).max(15_000_000),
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
  // Accept image/* OR empty/octet-stream (common on Windows/iOS for AVIF & HEIC/HEIF)
  const match = dataUrl.match(/^data:([^;,]*);base64,(.+)$/i);
  if (!match) {
    throw new Error('Unsupported image format. Please provide a valid base64 image.');
  }

  let mimeType = (match[1] || '').trim().toLowerCase();
  const extFromName = (filename || '').split('.').pop()?.trim().toLowerCase() || '';

  if ((!mimeType || mimeType === 'application/octet-stream') && extFromName in EXTENSION_TO_MIME) {
    mimeType = EXTENSION_TO_MIME[extFromName];
  }

  let ext = ALLOWED_IMAGE_MIME[mimeType];
  if (!ext && extFromName in EXTENSION_TO_MIME) {
    mimeType = EXTENSION_TO_MIME[extFromName];
    ext = ALLOWED_IMAGE_MIME[mimeType];
  }

  if (!ext) {
    throw new Error(
      'অসমর্থিত ছবির ফরম্যাট। অনুগ্রহ করে JPG, PNG, WebP, GIF, AVIF, HEIC/HEIF, BMP বা TIFF ছবি আপলোড করুন।'
    );
  }

  const base64 = match[2];
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('ছবির সাইজ সর্বোচ্চ ১০ MB হতে পারে।');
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
