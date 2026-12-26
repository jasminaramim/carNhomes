import { FaqRecord } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';

export async function fetchFaqs(includeInactive = false): Promise<FaqRecord[]> {
  try {
    const list = await apiFetch<FaqRecord[]>(`/api/faqs${includeInactive ? '?all=true' : ''}`);
    return list.map(normalizeDate);
  } catch {
    return [];
  }
}

export async function saveFaq(data: {
  id?: string;
  questionBn: string;
  answerBn: string;
  questionEn: string;
  answerEn: string;
  category?: string;
  sortOrder: number;
  active: boolean;
}): Promise<string> {
  if (data.id) {
    await apiFetch(`/api/faqs/${encodeURIComponent(data.id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return data.id;
  }
  const created = await apiFetch<FaqRecord>('/api/faqs', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return created.id;
}

export async function deleteFaq(id: string): Promise<void> {
  await apiFetch(`/api/faqs/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
