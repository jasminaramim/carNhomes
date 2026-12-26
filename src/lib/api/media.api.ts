import { apiFetch, getAuthHeaders } from './client';

const ACCEPTED_IMAGE_EXTENSIONS = /\.(jpe?g|jfif|pjpeg|png|webp|gif|avif|heic|heif|bmp|tiff?)$/i;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবি পড়তে সমস্যা হয়েছে।'));
    reader.readAsDataURL(file);
  });
}

async function compressLargeImageIfNeeded(file: File): Promise<string> {
  const isHeic = /\.(heic|heif)$/i.test(file.name) || /^image\/(heic|heif)/i.test(file.type);
  if (isHeic || file.type === 'image/gif' || file.size <= 2.8 * 1024 * 1024) {
    return readFileAsDataUrl(file);
  }
  try {
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode_failed'));
        el.src = imgUrl;
      });
      const maxDim = 1920;
      let { naturalWidth: w, naturalHeight: h } = img;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return readFileAsDataUrl(file);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.86);
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  } catch {
    return readFileAsDataUrl(file);
  }
}

export async function uploadLocalImage(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  const hasImageMime = Boolean(file.type && file.type.toLowerCase().startsWith('image/'));
  const hasImageExt = ACCEPTED_IMAGE_EXTENSIONS.test(file.name || '');
  if (!hasImageMime && !hasImageExt) {
    throw new Error('শুধুমাত্র ছবি ফাইল (JPG, PNG, WebP, GIF, AVIF, HEIC/HEIF, BMP, TIFF) আপলোড করা যাবে।');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('ছবির সাইজ সর্বোচ্চ ১০ MB হতে পারে।');
  }

  onProgress?.(8);
  const dataUrl = await compressLargeImageIfNeeded(file);
  onProgress?.(20);

  if (!onProgress) {
    const res = await apiFetch<{ url: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    return res.url;
  }

  const headers = await getAuthHeaders();

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload', true);
    xhr.timeout = 45000;
    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = 20 + Math.round((ev.loaded / ev.total) * 65);
        onProgress(Math.min(85, pct));
      }
    };
    xhr.upload.onload = () => {
      onProgress(90);
    };

    xhr.onload = () => {
      let json: { url?: string; error?: string } = {};
      try {
        json = JSON.parse(xhr.responseText || '{}') as { url?: string; error?: string };
      } catch {
        // ignore parse error
      }
      if (xhr.status >= 200 && xhr.status < 300 && json.url) {
        onProgress(100);
        resolve(json.url);
      } else {
        reject(new Error(json.error || `Request failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('ইন্টারনেট সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'));
    xhr.ontimeout = () => reject(new Error('ছবি আপলোড হতে বেশি সময় লাগছে। আবার চেষ্টা করুন।'));

    xhr.send(JSON.stringify({ filename: file.name, dataUrl }));
  });
}

export interface MediaStatusInfo {
  image: {
    activeProvider: 'imgbb' | 's3' | 'mongo';
    providers: Record<'imgbb' | 's3' | 'mongo', { configured: boolean; label: string }>;
  };
  video: {
    activeProvider: 'youtube' | 's3';
    providers: {
      youtube: {
        configured: boolean;
        connected: boolean;
        channelId: string;
        channelTitle: string;
        channelThumbnail: string;
        label: string;
      };
      s3: { configured: boolean; label: string };
    };
  };
}

export async function fetchMediaStatus(): Promise<MediaStatusInfo> {
  return apiFetch<MediaStatusInfo>('/api/media/status');
}

export async function getYouTubeConnectUrl(): Promise<{ authUrl: string; state: string }> {
  return apiFetch<{ authUrl: string; state: string }>('/api/media/youtube/connect');
}

export async function disconnectYouTubeChannel(): Promise<void> {
  await apiFetch('/api/media/youtube/disconnect', { method: 'POST' });
}

export async function createVideoUploadSession(payload: {
  title: string;
  description?: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  privacyStatus?: 'public' | 'unlisted' | 'private';
}): Promise<{
  provider: 'youtube' | 's3';
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  publicUrl?: string;
  expiresInSeconds: number;
}> {
  return apiFetch('/api/media/video/upload-session', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
