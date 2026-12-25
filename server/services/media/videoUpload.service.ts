import type { Db } from 'mongodb';
import { Collections } from '../../models/collections.ts';
import {
  ALLOWED_VIDEO_MIME,
  sanitizeFilenameBase,
  type VideoStorageProvider,
  type VideoUploadSessionResult,
} from './media.types.ts';

interface YouTubeOAuthRecord {
  id: 'youtube_oauth';
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  channelId: string;
  channelTitle: string;
  channelThumbnail: string;
  connectedAt: Date;
  updatedAt: Date;
}

export interface VideoUploadInput {
  title: string;
  description?: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  privacyStatus: 'public' | 'unlisted' | 'private';
  origin?: string;
}

export class VideoUploadService {
  /** Reads active video provider dynamically from .env so switching requires no code change. */
  getProvider(): VideoStorageProvider {
    const raw = (process.env.VIDEO_STORAGE_PROVIDER || '').trim().toLowerCase();
    if (raw === 's3') return 's3';
    return 'youtube';
  }

  isYouTubeConfigured(): boolean {
    return Boolean(
      process.env.YOUTUBE_CLIENT_ID?.trim() &&
        process.env.YOUTUBE_CLIENT_SECRET?.trim() &&
        process.env.YOUTUBE_REDIRECT_URI?.trim()
    );
  }

  isS3Configured(): boolean {
    return Boolean(
      process.env.AWS_ACCESS_KEY_ID?.trim() &&
        process.env.AWS_SECRET_ACCESS_KEY?.trim() &&
        process.env.AWS_S3_BUCKET?.trim()
    );
  }

  async getStatus(db: Db) {
    const activeProvider = this.getProvider();
    const yt = await this.getYouTubeConnectionStatus(db);
    return {
      activeProvider,
      providers: {
        youtube: {
          configured: this.isYouTubeConfigured(),
          connected: yt.connected,
          channelId: yt.channelId,
          channelTitle: yt.channelTitle,
          channelThumbnail: yt.channelThumbnail,
          label: 'YouTube Data API v3 (Primary Free)',
        },
        s3: {
          configured: this.isS3Configured(),
          label: 'AWS S3 (Backup / Production)',
        },
      },
    };
  }

  async getYouTubeConnectionStatus(db: Db) {
    const doc = (await Collections.settings(db).findOne({ id: 'youtube_oauth' })) as YouTubeOAuthRecord | null;
    if (!doc || !doc.refreshToken) {
      return {
        configured: this.isYouTubeConfigured(),
        connected: false,
        channelId: '',
        channelTitle: '',
        channelThumbnail: '',
      };
    }
    return {
      configured: this.isYouTubeConfigured(),
      connected: true,
      channelId: doc.channelId || '',
      channelTitle: doc.channelTitle || 'Connected Channel',
      channelThumbnail: doc.channelThumbnail || '',
    };
  }

  getYouTubeAuthUrl(state: string): string {
    if (!this.isYouTubeConfigured()) {
      throw new Error('YouTube OAuth credentials (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REDIRECT_URI) are missing in server/.env.');
    }
    const params = new URLSearchParams({
      client_id: process.env.YOUTUBE_CLIENT_ID!.trim(),
      redirect_uri: process.env.YOUTUBE_REDIRECT_URI!.trim(),
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/youtube.upload',
        'https://www.googleapis.com/auth/youtube.readonly',
        'https://www.googleapis.com/auth/youtube.force-ssl',
      ].join(' '),
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async handleYouTubeCallback(db: Db, code: string) {
    if (!this.isYouTubeConfigured()) {
      throw new Error('YouTube OAuth credentials are missing in server/.env.');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.YOUTUBE_CLIENT_ID!.trim(),
        client_secret: process.env.YOUTUBE_CLIENT_SECRET!.trim(),
        redirect_uri: process.env.YOUTUBE_REDIRECT_URI!.trim(),
        grant_type: 'authorization_code',
      }).toString(),
    });

    const tokenData = (await tokenRes.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || 'Failed to exchange Google OAuth code.');
    }

    // Fetch connected YouTube channel metadata
    const chRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const chData = (await chRes.json().catch(() => ({}))) as {
      items?: Array<{ id?: string; snippet?: { title?: string; thumbnails?: { default?: { url?: string } } } }>;
    };
    const ch = chData.items?.[0];
    const now = new Date();

    const existing = (await Collections.settings(db).findOne({ id: 'youtube_oauth' })) as YouTubeOAuthRecord | null;
    const refreshToken = tokenData.refresh_token || existing?.refreshToken || '';
    if (!refreshToken) {
      throw new Error('Google did not return a refresh token. Please disconnect and reconnect with consent.');
    }

    const record: YouTubeOAuthRecord = {
      id: 'youtube_oauth',
      accessToken: tokenData.access_token,
      refreshToken,
      expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
      channelId: ch?.id || '',
      channelTitle: ch?.snippet?.title || 'YouTube Channel',
      channelThumbnail: ch?.snippet?.thumbnails?.default?.url || '',
      connectedAt: existing?.connectedAt || now,
      updatedAt: now,
    };

    await Collections.settings(db).updateOne({ id: 'youtube_oauth' }, { $set: record }, { upsert: true });
    return {
      connected: true,
      channelId: record.channelId,
      channelTitle: record.channelTitle,
      channelThumbnail: record.channelThumbnail,
    };
  }

  async disconnectYouTube(db: Db): Promise<void> {
    await Collections.settings(db).deleteOne({ id: 'youtube_oauth' });
  }

  extractYouTubeVideoId(url?: string): string | null {
    if (!url) return null;
    const m = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    );
    return m?.[1] || null;
  }

  async deleteYouTubeVideo(db: Db, videoUrl?: string): Promise<{ deleted: boolean; error?: string }> {
    const videoId = this.extractYouTubeVideoId(videoUrl);
    if (!videoId) {
      return { deleted: false, error: 'Valid YouTube video ID not found.' };
    }
    if (!this.isYouTubeConfigured()) {
      return { deleted: false, error: 'YouTube OAuth is not configured.' };
    }
    try {
      const accessToken = await this.getValidYouTubeAccessToken(db);
      const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?id=${encodeURIComponent(videoId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.status === 204 || res.ok) {
        return { deleted: true };
      }
      const errText = await res.text().catch(() => '');
      return {
        deleted: false,
        error: `YouTube delete failed (${res.status}): ${errText.slice(0, 140)}`,
      };
    } catch (err) {
      return { deleted: false, error: err instanceof Error ? err.message : 'YouTube delete error.' };
    }
  }

  private async getValidYouTubeAccessToken(db: Db): Promise<string> {
    const doc = (await Collections.settings(db).findOne({ id: 'youtube_oauth' })) as YouTubeOAuthRecord | null;
    if (!doc || !doc.refreshToken) {
      throw new Error('YouTube চ্যানেল কানেক্ট করা নেই। অনুগ্রহ করে আগে Connect YouTube বাটনে ক্লিক করুন।');
    }
    if (doc.accessToken && doc.expiresAt > Date.now() + 60_000) {
      return doc.accessToken;
    }

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.YOUTUBE_CLIENT_ID!.trim(),
        client_secret: process.env.YOUTUBE_CLIENT_SECRET!.trim(),
        refresh_token: doc.refreshToken,
        grant_type: 'refresh_token',
      }).toString(),
    });
    const json = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
    if (!res.ok || !json.access_token) {
      throw new Error(json.error_description || 'YouTube token refresh failed. Please reconnect your channel.');
    }
    await Collections.settings(db).updateOne(
      { id: 'youtube_oauth' },
      {
        $set: {
          accessToken: json.access_token,
          expiresAt: Date.now() + (json.expires_in || 3600) * 1000,
          updatedAt: new Date(),
        },
      }
    );
    return json.access_token;
  }

  async createUploadSession(db: Db, input: VideoUploadInput): Promise<VideoUploadSessionResult> {
    const provider = this.getProvider();
    if (provider === 's3') {
      return this.createS3UploadSession(input);
    }
    return this.createYouTubeUploadSession(db, input);
  }

  private async createYouTubeUploadSession(db: Db, input: VideoUploadInput): Promise<VideoUploadSessionResult> {
    if (!this.isYouTubeConfigured()) {
      throw new Error('YouTube OAuth credentials are missing in server/.env.');
    }
    const accessToken = await this.getValidYouTubeAccessToken(db);

    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(input.fileSize),
      'X-Upload-Content-Type': input.mimeType,
    };
    if (input.origin) {
      headers.Origin = input.origin;
    }

    const initRes = await fetch(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          snippet: {
            title: input.title,
            description: input.description || 'Uploaded via CarNhomes Admin Dashboard',
            categoryId: '2', // Autos & Vehicles
          },
          status: {
            privacyStatus: input.privacyStatus,
          },
        }),
      }
    );

    const uploadUrl = initRes.headers.get('location');
    if (!initRes.ok || !uploadUrl) {
      const errBody = await initRes.text().catch(() => '');
      throw new Error(`YouTube upload session failed (${initRes.status}): ${errBody.slice(0, 200)}`);
    }

    return {
      provider: 'youtube',
      uploadUrl,
      method: 'PUT',
      headers: {
        'Content-Type': input.mimeType,
      },
      expiresInSeconds: 3600,
    };
  }

  private async createS3UploadSession(input: VideoUploadInput): Promise<VideoUploadSessionResult> {
    if (!this.isS3Configured()) {
      throw new Error('AWS S3 credentials are missing in server/.env.');
    }
    const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
    const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');

    const region = process.env.AWS_REGION?.trim() || 'ap-southeast-1';
    const bucket = process.env.AWS_S3_BUCKET!.trim();
    const ext = ALLOWED_VIDEO_MIME[input.mimeType.toLowerCase()] || 'mp4';
    const key = `videos/${sanitizeFilenameBase(input.filename)}-${Date.now()}.${ext}`;

    const client = new S3Client({
      region,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!.trim(),
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!.trim(),
      },
    });

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: input.mimeType,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });

    const baseUrl =
      process.env.AWS_S3_PUBLIC_BASE_URL?.trim().replace(/\/+$/, '') ||
      `https://${bucket}.s3.${region}.amazonaws.com`;

    return {
      provider: 's3',
      uploadUrl,
      method: 'PUT',
      headers: {
        'Content-Type': input.mimeType,
      },
      publicUrl: `${baseUrl}/${key}`,
      expiresInSeconds: 900,
    };
  }
}

export const videoUploadService = new VideoUploadService();
