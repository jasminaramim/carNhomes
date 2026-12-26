import { ReviewRecord } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';
import { getPublicSeedReviews } from './seeds';

export async function fetchPublishedReviews(includeHidden = false): Promise<ReviewRecord[]> {
  try {
    const list = await apiFetch<ReviewRecord[]>(`/api/reviews${includeHidden ? '?all=true' : ''}`);
    if (list.length > 0 || includeHidden) return list.map(normalizeDate);
    return getPublicSeedReviews();
  } catch {
    return includeHidden ? [] : getPublicSeedReviews();
  }
}

export async function submitReview(input: {
  userId: string;
  authorName: string;
  rating: number;
  itemContext?: string;
  location?: string;
  comment: string;
  photoUrl?: string;
  authorPhoto?: string;
}): Promise<string> {
  const res = await apiFetch<ReviewRecord>('/api/reviews', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.id;
}

export async function updateOwnReview(
  id: string,
  updates: {
    authorName: string;
    rating: number;
    itemContext?: string;
    location?: string;
    comment: string;
    photoUrl?: string;
  }
): Promise<void> {
  await apiFetch(`/api/reviews/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function adminUpdateReview(
  id: string,
  updates: { status?: 'published' | 'hidden'; verified?: boolean }
): Promise<void> {
  await apiFetch(`/api/reviews/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function adminDeleteReview(id: string): Promise<void> {
  await apiFetch(`/api/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
