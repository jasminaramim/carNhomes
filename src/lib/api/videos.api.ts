import { VideoRecord } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';
import { getPublicSeedVideos } from './seeds';

export async function fetchVideos(includeInactive = false): Promise<VideoRecord[]> {
  try {
    const list = await apiFetch<VideoRecord[]>(`/api/videos${includeInactive ? '?all=true' : ''}`);
    if (list.length > 0 || includeInactive) return list.map(normalizeDate);
    return getPublicSeedVideos();
  } catch {
    return includeInactive ? [] : getPublicSeedVideos();
  }
}

export async function saveVideo(data: {
  id?: string;
  category: VideoRecord['category'];
  title: string;
  summary: string;
  videoUrl?: string;
  thumbnail: string;
  duration?: string;
  viewsLabel?: string;
  highlights?: string[];
  featured: boolean;
  active: boolean;
}): Promise<string> {
  if (data.id) {
    await apiFetch(`/api/videos/${encodeURIComponent(data.id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return data.id;
  }
  const created = await apiFetch<VideoRecord>('/api/videos', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return created.id;
}

export async function deleteVideo(
  id: string,
  deleteFromYoutube = false
): Promise<{ deleted: boolean; youtubeDeleted?: boolean; youtubeError?: string }> {
  const qs = deleteFromYoutube ? '?deleteFromYoutube=true' : '';
  return apiFetch(`/api/videos/${encodeURIComponent(id)}${qs}`, { method: 'DELETE' });
}
