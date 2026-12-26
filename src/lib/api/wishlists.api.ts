import { WishlistRecord } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';

export async function fetchUserWishlist(_userId: string): Promise<WishlistRecord[]> {
  const list = await apiFetch<WishlistRecord[]>('/api/wishlists');
  return list.map(normalizeDate);
}

export async function addToWishlist(input: {
  userId: string;
  itemId: string;
  itemType: 'listing' | 'accessory';
  title: string;
  price: number;
  image?: string;
  location?: string;
}): Promise<WishlistRecord> {
  return apiFetch<WishlistRecord>('/api/wishlists', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function removeFromWishlist(wishlistDocId: string): Promise<void> {
  await apiFetch(`/api/wishlists/${encodeURIComponent(wishlistDocId)}`, { method: 'DELETE' });
}
