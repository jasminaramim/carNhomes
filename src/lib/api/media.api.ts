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

async function optimizeImageForUpload(file: File): Promise<{ dataUrl: string; filename: string }> {
  const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name);
  const isHeic = /\.(heic|heif)$/i.test(file.name) || /^image\/(heic|heif)/i.test(file.type);
  const isAvifOrExotic =
    /\.(avif|bmp|tiff?)$/i.test(file.name) || /^image\/(avif|bmp|x-ms-bmp|tiff)/i.test(file.type);

  // Small standard JPG/PNG/WebP and animated GIFs upload directly as-is
  if (isGif || (!isAvifOrExotic && !isHeic && file.size <= 500 * 1024)) {
    return { dataUrl: await readFileAsDataUrl(file), filename: file.name };
  }

  // Try fast native browser decode -> crisp resized JPEG (works instantly for AVIF, JPG, PNG, WebP, BMP, Safari HEIC)
  try {
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode_failed'));
        el.src = imgUrl;
      });
      const maxDim = 1600;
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
      if (!ctx) return { dataUrl: await readFileAsDataUrl(file), filename: file.name };
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const jpgName = (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg';
      return { dataUrl: jpegDataUrl, filename: jpgName };
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  } catch {
    // Fallback to raw bytes (server handles AVIF/HEIC/TIFF conversion via sharp / heic-convert)
    return { dataUrl: await readFileAsDataUrl(file), filename: file.name };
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

  onProgress?.(10);
  const { dataUrl, filename } = await optimizeImageForUpload(file);
  onProgress?.(25);

  if (!onProgress) {
    const res = await apiFetch<{ url: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ filename, dataUrl }),
    });
    return res.url;
  }

  const headers = await getAuthHeaders();

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload', true);
    xhr.timeout = 30000;
    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = 25 + Math.round((ev.loaded / ev.total) * 60);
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

    xhr.send(JSON.stringify({ filename, dataUrl }));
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
