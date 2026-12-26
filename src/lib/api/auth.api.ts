import { UserRole } from '../../types/marketplace';
import { getLocalAuthToken, setLocalAuthToken } from './client';

export interface LocalAuthUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  photoURL: string;
  role: UserRole;
}

export async function loginWithEmailApi(
  email: string,
  password: string
): Promise<{ token: string; user: LocalAuthUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = (await res.json()) as { token?: string; user?: LocalAuthUser; error?: string };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error || 'লগইন ব্যর্থ হয়েছে।');
  }
  setLocalAuthToken(data.token);
  return { token: data.token, user: data.user };
}

export async function registerWithEmailApi(
  name: string,
  email: string,
  password: string
): Promise<{ token: string; user: LocalAuthUser }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = (await res.json()) as { token?: string; user?: LocalAuthUser; error?: string };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error || 'অ্যাকাউন্ট তৈরি ব্যর্থ হয়েছে।');
  }
  setLocalAuthToken(data.token);
  return { token: data.token, user: data.user };
}

export async function fetchLocalMeApi(): Promise<LocalAuthUser | null> {
  const token = getLocalAuthToken();
  if (!token) return null;
  const res = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    setLocalAuthToken(null);
    return null;
  }
  const data = (await res.json()) as { user?: LocalAuthUser };
  return data.user || null;
}
