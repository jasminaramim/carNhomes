import { Binary, type Db } from 'mongodb';
import { Collections } from '../../models/collections.ts';
import {
  type ImageStorageProvider,
  type ImageUploadResult,
  type ParsedImage,
  parseAndValidateImageDataUrl,
} from './media.types.ts';

export class ImageUploadService {
  /** Reads active provider dynamically from .env so switching requires no code change. */
  getProvider(): ImageStorageProvider {
    const raw = (process.env.IMAGE_STORAGE_PROVIDER || '').trim().toLowerCase();
    if (raw === 'imgbb' || raw === 's3' || raw === 'mongo') return raw;
    if (process.env.IMGBB_API_KEY?.trim()) return 'imgbb';
    if (this.isS3Configured()) return 's3';
    return 'mongo';
  }

  isImgBBConfigured(): boolean {
    return Boolean(process.env.IMGBB_API_KEY?.trim());
  }

  isS3Configured(): boolean {
    return Boolean(
      process.env.AWS_ACCESS_KEY_ID?.trim() &&
        process.env.AWS_SECRET_ACCESS_KEY?.trim() &&
        process.env.AWS_S3_BUCKET?.trim()
    );
  }

  getStatus() {
    const activeProvider = this.getProvider();
    return {
      activeProvider,
      providers: {
        imgbb: { configured: this.isImgBBConfigured(), label: 'ImgBB (Free Temporary)' },
        s3: { configured: this.isS3Configured(), label: 'AWS S3 (Backup / Production)' },
        mongo: { configured: true, label: 'MongoDB Binary (Fallback)' },
      },
    };
  }

  async upload(db: Db, dataUrl: string, filename: string | undefined, uploadedBy: string): Promise<ImageUploadResult> {
    const parsed = parseAndValidateImageDataUrl(dataUrl, filename);
    const provider = this.getProvider();

    if (provider === 'imgbb') {
      if (!this.isImgBBConfigured()) {
        throw new Error('IMGBB_API_KEY is missing in server/.env.');
      }
      return this.uploadToImgBB(parsed);
    }

    if (provider === 's3') {
      if (!this.isS3Configured()) {
        throw new Error('AWS S3 credentials (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_S3_BUCKET) are missing in server/.env.');
      }
      return this.uploadToS3(parsed);
    }

    return this.uploadToMongo(db, parsed, uploadedBy);
  }

  private async uploadToImgBB(parsed: ParsedImage): Promise<ImageUploadResult> {
    const apiKey = process.env.IMGBB_API_KEY!.trim();
    const form = new URLSearchParams();
    form.set('key', apiKey);
    form.set('image', parsed.base64);
    form.set('name', parsed.safeId.replace(/\.[^.]+$/, ''));

    const res = await fetch('https://api.imgbb.com/1/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });

    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      data?: { id?: string; url?: string; display_url?: string };
      error?: { message?: string };
    };

    if (!res.ok || !json.success || !(json.data?.display_url || json.data?.url)) {
      throw new Error(json.error?.message || 'ImgBB image upload failed.');
    }

    return {
      id: json.data.id || parsed.safeId,
      url: json.data.display_url || json.data.url!,
      storage: 'imgbb',
    };
  }

  private async uploadToS3(parsed: ParsedImage): Promise<ImageUploadResult> {
    const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
    const region = process.env.AWS_REGION?.trim() || 'ap-southeast-1';
    const bucket = process.env.AWS_S3_BUCKET!.trim();
    const key = `images/${parsed.safeId}`;

    const client = new S3Client({
      region,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!.trim(),
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!.trim(),
      },
    });

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: parsed.buffer,
        ContentType: parsed.mimeType,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    const baseUrl =
      process.env.AWS_S3_PUBLIC_BASE_URL?.trim().replace(/\/+$/, '') ||
      `https://${bucket}.s3.${region}.amazonaws.com`;

    return {
      id: key,
      url: `${baseUrl}/${key}`,
      storage: 's3',
    };
  }

  private async uploadToMongo(db: Db, parsed: ParsedImage, uploadedBy: string): Promise<ImageUploadResult> {
    await Collections.uploads(db).insertOne({
      id: parsed.safeId,
      filename: parsed.filename,
      mimeType: parsed.mimeType,
      size: parsed.buffer.length,
      data: new Binary(parsed.buffer),
      uploadedBy,
      createdAt: new Date(),
    });
    return {
      id: parsed.safeId,
      url: `/api/uploads/${parsed.safeId}`,
      storage: 'mongo',
    };
  }
}

export const imageUploadService = new ImageUploadService();
