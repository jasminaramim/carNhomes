import { Timestamp } from 'firebase/firestore';
import {
  AccessoryItem,
  CategoryItem,
  ListingCategory,
  ListingItem,
  ListingStatus,
  ReviewRecord,
  VideoRecord,
} from '../../types/marketplace';
import {
  SEED_ACCESSORIES,
  SEED_BIKES,
  SEED_CARS,
  SEED_CATEGORIES,
  SEED_PROPERTIES,
  SEED_REVIEWS,
  SEED_VIDEOS,
} from '../../../server/seedData';
import { apiFetch } from './client';

function makeSeedTimestamp(daysAgo = 0): Timestamp {
  return Timestamp.fromDate(new Date(Date.now() - daysAgo * 86400000));
}

export function getPublicSeedCategories(section?: string): CategoryItem[] {
  return SEED_CATEGORIES.filter((c) => !section || c.section === section)
    .map((c) => ({
      id: c.slug,
      slug: c.slug,
      name: c.name,
      section: c.section,
      description: c.description,
      active: true,
      sortOrder: c.sortOrder,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getPublicSeedListings(category?: ListingCategory): ListingItem[] {
  const all = [...SEED_CARS, ...SEED_BIKES, ...SEED_PROPERTIES].map((item, idx) => ({
    id: item.id,
    ownerId: 'system_seed',
    sellerName: 'CarNhomes Official',
    sellerVerified: true,
    sellerWhatsapp: '',
    category: item.category as ListingCategory,
    subCategory: item.subCategory,
    title: item.title,
    brand: item.brand || '',
    model: item.model || '',
    year: item.year,
    price: item.price,
    negotiable: item.negotiable,
    location: item.location,
    description: item.description,
    images: item.images,
    specs: item.specs,
    status: 'approved' as ListingStatus,
    featured: item.featured,
    createdAt: makeSeedTimestamp(idx),
  }));
  return category ? all.filter((item) => item.category === category) : all;
}

export function getPublicSeedAccessories(): AccessoryItem[] {
  return (SEED_ACCESSORIES as unknown as AccessoryItem[]).map((acc, idx) => ({
    ...acc,
    active: true,
    createdAt: makeSeedTimestamp(idx),
  }));
}

export function getPublicSeedReviews(): ReviewRecord[] {
  return (SEED_REVIEWS as unknown as ReviewRecord[]).map((rev, idx) => ({
    ...rev,
    userId: 'system_seed',
    status: 'published' as const,
    createdAt: makeSeedTimestamp(idx),
  }));
}

export function getPublicSeedVideos(): VideoRecord[] {
  return (SEED_VIDEOS as unknown as VideoRecord[]).map((vid, idx) => ({
    ...vid,
    createdAt: makeSeedTimestamp(idx),
    updatedAt: makeSeedTimestamp(idx),
  }));
}

export async function seedStarterCatalog(_adminUid: string, _adminName: string): Promise<number> {
  const res = await apiFetch<{ seeded: number }>('/api/admin/seed', { method: 'POST' });
  return res.seeded;
}
