import { ListingCategory, ListingItem, ListingSpecs, ListingStatus } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';
import { getPublicSeedListings } from './seeds';

export interface CreateListingInput {
  ownerId: string;
  sellerName: string;
  sellerVerified?: boolean;
  sellerWhatsapp?: string;
  sellerPhone?: string;
  category: ListingCategory;
  subCategory?: string;
  title: string;
  brand?: string;
  model?: string;
  year?: number;
  price: number;
  negotiable: boolean;
  location: string;
  description: string;
  images: string[];
  specs: ListingSpecs;
  asAdminApproved?: boolean;
  featured?: boolean;
}

export async function fetchApprovedListings(category?: ListingCategory, maxItems = 60): Promise<ListingItem[]> {
  try {
    const params = new URLSearchParams({ limit: String(maxItems) });
    if (category) params.set('category', category);
    const list = await apiFetch<ListingItem[]>(`/api/listings?${params.toString()}`);
    if (list.length > 0) return list.map(normalizeDate);
    return getPublicSeedListings(category).slice(0, maxItems);
  } catch {
    return getPublicSeedListings(category).slice(0, maxItems);
  }
}

export async function fetchListingById(id: string): Promise<ListingItem | null> {
  try {
    const item = await apiFetch<ListingItem>(`/api/listings/${encodeURIComponent(id)}`);
    return normalizeDate(item);
  } catch {
    return getPublicSeedListings().find((item) => item.id === id) || null;
  }
}

export async function fetchSellerListings(_ownerId: string): Promise<ListingItem[]> {
  const list = await apiFetch<ListingItem[]>('/api/listings?mine=true');
  return list.map(normalizeDate);
}

export async function fetchAllListingsAdmin(): Promise<ListingItem[]> {
  const list = await apiFetch<ListingItem[]>('/api/listings?all=true');
  return list.map(normalizeDate);
}

export async function createListing(input: CreateListingInput): Promise<string> {
  const created = await apiFetch<ListingItem>('/api/listings', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return created.id;
}

export async function updateSellerListing(
  id: string,
  input: Partial<Omit<CreateListingInput, 'ownerId' | 'asAdminApproved' | 'featured' | 'sellerVerified'>>
): Promise<void> {
  await apiFetch(`/api/listings/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function adminUpdateListingStatus(
  id: string,
  updates: { status?: ListingStatus; featured?: boolean; sellerVerified?: boolean }
): Promise<void> {
  await apiFetch(`/api/listings/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function toggleSellerListingSold(id: string, nextStatus: 'sold' | 'approved'): Promise<void> {
  await apiFetch(`/api/listings/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({ status: nextStatus }),
  });
}

export async function deleteListing(id: string): Promise<void> {
  await apiFetch(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
