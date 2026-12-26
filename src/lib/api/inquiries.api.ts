import { InquiryRecord } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';

export async function submitInquiry(input: {
  senderId?: string;
  recipientId: string;
  listingId?: string;
  listingTitle?: string;
  name: string;
  phone?: string;
  email?: string;
  message: string;
}): Promise<string> {
  const res = await apiFetch<InquiryRecord>('/api/inquiries', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.id;
}

export async function fetchMyInquiries(_recipientId: string): Promise<InquiryRecord[]> {
  const list = await apiFetch<InquiryRecord[]>('/api/inquiries');
  return list.map(normalizeDate);
}

export async function fetchAllInquiriesAdmin(): Promise<InquiryRecord[]> {
  const list = await apiFetch<InquiryRecord[]>('/api/inquiries?all=true');
  return list.map(normalizeDate);
}

export async function updateInquiryStatus(id: string, status: 'new' | 'read' | 'resolved'): Promise<void> {
  await apiFetch(`/api/inquiries/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
}
