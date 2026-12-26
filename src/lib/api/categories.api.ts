import { CategoryItem } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';
import { getPublicSeedCategories } from './seeds';

export async function fetchCategories(includeInactive = false, section?: string): Promise<CategoryItem[]> {
  try {
    const params = new URLSearchParams();
    if (includeInactive) params.set('all', 'true');
    if (section) params.set('section', section);
    const list = await apiFetch<CategoryItem[]>(`/api/categories?${params.toString()}`);
    if (list.length > 0 || includeInactive) return list.map(normalizeDate);
    return getPublicSeedCategories(section);
  } catch {
    return includeInactive ? [] : getPublicSeedCategories(section);
  }
}

export async function saveCategory(data: {
  id?: string;
  name: string;
  section: CategoryItem['section'];
  description?: string;
  image?: string;
  active: boolean;
  sortOrder: number;
}): Promise<string> {
  const res = await apiFetch<{ id: string }>('/api/categories', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return res.id;
}

export async function deleteCategory(id: string): Promise<void> {
  await apiFetch(`/api/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
