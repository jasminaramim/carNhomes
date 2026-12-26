import { PublicProfile, UserPrivate, UserRole } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';

export async function ensureUserProfile(_authUser: {
  uid: string;
  displayName: string | null;
  email: string | null;
  emailVerified: boolean;
  photoURL: string | null;
}): Promise<UserPrivate> {
  const docItem = await apiFetch<UserPrivate>('/api/users/me');
  return normalizeDate(docItem);
}

export async function updateUserProfile(
  _uid: string,
  updates: {
    displayName: string;
    phone?: string;
    address?: string;
    city?: string;
    businessName?: string;
    photoURL?: string;
    role?: 'customer' | 'seller';
  }
): Promise<void> {
  await apiFetch('/api/users/me', { method: 'PUT', body: JSON.stringify(updates) });
}

export async function fetchAllUsersAdmin(): Promise<UserPrivate[]> {
  const list = await apiFetch<UserPrivate[]>('/api/users');
  return list.map(normalizeDate);
}

export async function fetchAllPublicProfiles(): Promise<Record<string, PublicProfile>> {
  return apiFetch<Record<string, PublicProfile>>('/api/public-profiles');
}

export async function applyAsSeller(payload: {
  displayName?: string;
  age?: number;
  businessName: string;
  phone: string;
  city: string;
  address?: string;
  photo?: string;
}): Promise<{ applied: boolean; sellerApplicationStatus: 'pending' }> {
  return apiFetch('/api/users/apply-seller', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendSellerEmailOtpApi(): Promise<{
  ok: boolean;
  alreadyVerified?: boolean;
  emailVerified?: boolean;
  mailSent?: boolean;
  resendCooldownSeconds?: number;
  devOtp?: string;
}> {
  return apiFetch('/api/users/seller-verify/send-email-otp', { method: 'POST' });
}

export async function verifySellerEmailOtpApi(code: string): Promise<{ ok: boolean; emailVerified: boolean }> {
  return apiFetch('/api/users/seller-verify/verify-email-otp', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function sendSellerPhoneOtpApi(phone: string): Promise<{
  ok: boolean;
  phone: string;
  smsSent: boolean;
  smsError?: string;
  resendCooldownSeconds?: number;
  devOtp?: string;
}> {
  return apiFetch('/api/users/seller-verify/send-phone-otp', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
}

export async function verifySellerPhoneOtpApi(
  phone: string,
  code: string
): Promise<{ ok: boolean; phone: string; phoneVerified: boolean }> {
  return apiFetch('/api/users/seller-verify/verify-phone-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, code }),
  });
}

export async function adminUpdateUser(
  uid: string,
  updates: {
    status?: 'active' | 'suspended';
    role?: UserRole;
    verifiedSeller?: boolean;
    sellerApplicationStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  }
): Promise<void> {
  await apiFetch(`/api/users/${encodeURIComponent(uid)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}
