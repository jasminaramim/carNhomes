import { AccessoryItem } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';
import { getPublicSeedAccessories } from './seeds';

export async function fetchAccessories(includeInactive = false): Promise<AccessoryItem[]> {
  try {
    const list = await apiFetch<AccessoryItem[]>(`/api/accessories${includeInactive ? '?all=true' : ''}`);
    if (list.length > 0 || includeInactive) return list.map(normalizeDate);
    return getPublicSeedAccessories();
  } catch {
    return includeInactive ? [] : getPublicSeedAccessories();
  }
}

export async function fetchAccessoryById(id: string): Promise<AccessoryItem | null> {
  try {
    const item = await apiFetch<AccessoryItem>(`/api/accessories/${encodeURIComponent(id)}`);
    return normalizeDate(item);
  } catch {
    return getPublicSeedAccessories().find((a) => a.id === id) || null;
  }
}

export async function saveAccessory(data: {
  id?: string;
  sku: string;
  title: string;
  category: string;
  brand?: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  description: string;
  images: string[];
  rating?: number;
  featured: boolean;
  active: boolean;
}): Promise<string> {
  const res = await apiFetch<AccessoryItem>('/api/accessories', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return res.id;
}

export async function fetchSellerAccessories(): Promise<AccessoryItem[]> {
  return apiFetch<AccessoryItem[]>('/api/accessories?mine=true');
}

export async function updateSellerAccessory(
  id: string,
  data: Partial<{
    title: string;
    category: string;
    brand: string;
    sku: string;
    price: number;
    compareAtPrice: number | null;
    stock: number;
    description: string;
    images: string[];
    active: boolean;
  }>
): Promise<void> {
  await apiFetch(`/api/accessories/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteAccessory(id: string): Promise<void> {
  await apiFetch(`/api/accessories/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
