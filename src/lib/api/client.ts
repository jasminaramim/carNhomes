import { auth } from '../firebase';

export interface DbStatusInfo {
  engine: 'mongodb' | 'firestore_fallback';
  mongoConfigured: boolean;
  mongoConnected: boolean;
  message: string;
}

const LOCAL_AUTH_TOKEN_KEY = 'carnhomes_auth_token';

export function getLocalAuthToken(): string | null {
  try {
    return localStorage.getItem(LOCAL_AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setLocalAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(LOCAL_AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(LOCAL_AUTH_TOKEN_KEY);
    }
  } catch {
    // ignore storage error
  }
}

export async function getAuthHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra,
  };
  const localToken = getLocalAuthToken();
  if (localToken) {
    headers.Authorization = `Bearer ${localToken}`;
  } else if (auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = await getAuthHeaders((options.headers as Record<string, string>) || {});
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 20000);
  let res: Response;
  try {
    res = await fetch(url, { ...options, headers, signal: options.signal || controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('সার্ভার থেকে সাড়া পেতে বেশি সময় লাগছে। ইন্টারনেট সংযোগ চেক করে আবার চেষ্টা করুন।');
    }
    throw new Error('ইন্টারনেট সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
  } finally {
    window.clearTimeout(timeoutId);
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errData = (await res.json()) as { error?: string };
      if (errData.error) msg = errData.error;
    } catch {
      // keep fallback msg
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

// Convert ISO date strings returned by MongoDB into Timestamp-compatible objects
export function normalizeDate<T extends { createdAt?: unknown; updatedAt?: unknown }>(docItem: T): T {
  const wrap = (val: unknown) => {
    if (!val) return val;
    if (typeof val === 'object' && val !== null && 'toDate' in val) return val;
    const d = new Date(String(val));
    if (Number.isNaN(d.getTime())) return undefined;
    return {
      toDate: () => d,
      toMillis: () => d.getTime(),
    };
  };
  return {
    ...docItem,
    createdAt: wrap(docItem.createdAt),
    updatedAt: wrap(docItem.updatedAt),
  };
}

export async function checkDbStatus(_force = false): Promise<DbStatusInfo> {
  try {
    const res = await fetch('/api/db/status');
    if (res.ok) return (await res.json()) as DbStatusInfo;
  } catch {
    // ignore fetch error
  }
  return {
    engine: 'mongodb',
    mongoConfigured: false,
    mongoConnected: false,
    message: 'Unable to reach MongoDB API server.',
  };
}

export async function reconnectMongoAdmin(): Promise<DbStatusInfo> {
  return apiFetch<DbStatusInfo>('/api/db/reconnect', { method: 'POST' });
}
