import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  writeBatch,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  AccessoryItem,
  CategoryItem,
  InquiryRecord,
  ListingCategory,
  ListingItem,
  ListingSpecs,
  ListingStatus,
  MarketplaceSettings,
  OrderItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PublicProfile,
  ReviewRecord,
  UserPrivate,
  UserRole,
  VideoRecord,
  WishlistRecord,
} from '../types/marketplace';
import { ADMIN_EMAIL, DEFAULT_OFFICE_ADDRESS, sanitizeId } from './validation';
import {
  SEED_ACCESSORIES,
  SEED_BIKES,
  SEED_CARS,
  SEED_CATEGORIES,
  SEED_INQUIRIES,
  SEED_ORDERS,
  SEED_PROPERTIES,
  SEED_REVIEWS,
  SEED_USERS,
  SEED_VIDEOS,
} from '../../server/seedData';

export interface DbStatusInfo {
  engine: 'mongodb' | 'firestore_fallback';
  mongoConfigured: boolean;
  mongoConnected: boolean;
  message: string;
}

let cachedMongoConnected: boolean | null = null;

export async function checkDbStatus(force = false): Promise<DbStatusInfo> {
  try {
    const res = await fetch('/api/db/status');
    if (res.ok) {
      const data = (await res.json()) as DbStatusInfo;
      if (force || cachedMongoConnected === null || cachedMongoConnected !== data.mongoConnected) {
        cachedMongoConnected = data.mongoConnected;
      }
      return data;
    }
  } catch {
    // ignore fetch error
  }
  cachedMongoConnected = false;
  return {
    engine: 'firestore_fallback',
    mongoConfigured: false,
    mongoConnected: false,
    message: 'Add MONGODB_URI in Settings -> Secrets to activate MongoDB Atlas.',
  };
}

async function isMongoActive(): Promise<boolean> {
  if (cachedMongoConnected !== null) return cachedMongoConnected;
  const status = await checkDbStatus();
  return status.mongoConnected;
}

const LOCAL_AUTH_TOKEN_KEY = 'carnhomes_auth_token';

export interface LocalAuthUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  photoURL: string;
  role: UserRole;
}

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

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  const localToken = getLocalAuthToken();
  if (localToken) {
    headers.Authorization = `Bearer ${localToken}`;
  } else if (auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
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
function normalizeDate<T extends { createdAt?: unknown; updatedAt?: unknown }>(docItem: T): T {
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

function genId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) clean[k] = v;
  }
  return clean;
}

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
    category: item.category,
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
  return SEED_ACCESSORIES.map((acc, idx) => ({
    ...acc,
    active: true,
    createdAt: makeSeedTimestamp(idx),
  }));
}

export function getPublicSeedReviews(): ReviewRecord[] {
  return SEED_REVIEWS.map((rev, idx) => ({
    ...rev,
    userId: 'system_seed',
    status: 'published' as const,
    createdAt: makeSeedTimestamp(idx),
  }));
}

export function getPublicSeedVideos(): VideoRecord[] {
  return SEED_VIDEOS.map((vid, idx) => ({
    ...vid,
    createdAt: makeSeedTimestamp(idx),
    updatedAt: makeSeedTimestamp(idx),
  }));
}

// ---------- Users & Public Profiles ----------
export async function ensureUserProfile(authUser: {
  uid: string;
  displayName: string | null;
  email: string | null;
  emailVerified: boolean;
  photoURL: string | null;
}): Promise<UserPrivate> {
  if (await isMongoActive()) {
    const docItem = await apiFetch<UserPrivate>('/api/users/me');
    return normalizeDate(docItem);
  }

  const userRef = doc(db, 'users', authUser.uid);
  const pubRef = doc(db, 'publicProfiles', authUser.uid);
  const isBootstrappedAdmin =
    authUser.emailVerified && authUser.email?.toLowerCase() === ADMIN_EMAIL;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) return snap.data() as UserPrivate;
    const now = serverTimestamp();
    const displayName = (authUser.displayName || authUser.email?.split('@')[0] || 'CarNhomes Member').slice(0, 80);
    const initialRole: UserRole = isBootstrappedAdmin ? 'admin' : 'customer';
    const userData = stripUndefined({
      uid: authUser.uid,
      displayName,
      email: (authUser.email || 'user@example.com').slice(0, 160),
      photoURL: authUser.photoURL ? authUser.photoURL.slice(0, 500) : '',
      role: initialRole,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
    const pubData = stripUndefined({
      uid: authUser.uid,
      displayName,
      photoURL: authUser.photoURL ? authUser.photoURL.slice(0, 500) : '',
      verifiedSeller: isBootstrappedAdmin,
      createdAt: now,
      updatedAt: now,
    });
    const batch = writeBatch(db);
    batch.set(userRef, userData);
    batch.set(pubRef, pubData);
    if (isBootstrappedAdmin) {
      batch.set(doc(db, 'admins', authUser.uid), { uid: authUser.uid, createdAt: now });
    }
    await batch.commit();
    const fresh = await getDoc(userRef);
    return fresh.data() as UserPrivate;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${authUser.uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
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
  if (await isMongoActive()) {
    await apiFetch('/api/users/me', { method: 'PUT', body: JSON.stringify(updates) });
    return;
  }

  const userRef = doc(db, 'users', uid);
  const pubRef = doc(db, 'publicProfiles', uid);
  try {
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.update(
      userRef,
      stripUndefined({
        displayName: updates.displayName.trim().slice(0, 80),
        phone: (updates.phone ?? '').trim().slice(0, 32),
        address: (updates.address ?? '').trim().slice(0, 240),
        city: (updates.city ?? '').trim().slice(0, 64),
        businessName: (updates.businessName ?? '').trim().slice(0, 100),
        role: updates.role,
        updatedAt: now,
      })
    );
    batch.update(
      pubRef,
      stripUndefined({
        displayName: updates.displayName.trim().slice(0, 80),
        businessName: (updates.businessName ?? '').trim().slice(0, 100),
        location: (updates.city ?? '').trim().slice(0, 100),
        updatedAt: now,
      })
    );
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserPrivate[]> {
  if (await isMongoActive()) {
    const list = await apiFetch<UserPrivate[]>('/api/users');
    return list.map(normalizeDate);
  }
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserPrivate);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchAllPublicProfiles(): Promise<Record<string, PublicProfile>> {
  if (await isMongoActive()) {
    return apiFetch<Record<string, PublicProfile>>('/api/public-profiles');
  }
  try {
    const snap = await getDocs(query(collection(db, 'publicProfiles'), limit(100)));
    const map: Record<string, PublicProfile> = {};
    snap.forEach((d) => {
      map[d.id] = d.data() as PublicProfile;
    });
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'publicProfiles');
  }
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
  return apiFetch<{ applied: boolean; sellerApplicationStatus: 'pending' }>('/api/users/apply-seller', {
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
  if (await isMongoActive()) {
    await apiFetch(`/api/users/${encodeURIComponent(uid)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return;
  }
  try {
    const batch = writeBatch(db);
    const userPayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.status) userPayload.status = updates.status;
    if (updates.role) userPayload.role = updates.role;
    batch.update(doc(db, 'users', uid), userPayload);
    if (typeof updates.verifiedSeller === 'boolean') {
      batch.update(doc(db, 'publicProfiles', uid), {
        verifiedSeller: updates.verifiedSeller,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// ---------- Marketplace Settings ----------
export async function fetchMarketplaceSettings(): Promise<MarketplaceSettings> {
  if (await isMongoActive()) {
    try {
      return await apiFetch<MarketplaceSettings>('/api/settings');
    } catch {
      return { officeAddress: DEFAULT_OFFICE_ADDRESS };
    }
  }
  try {
    const snap = await getDoc(doc(db, 'settings', 'marketplace'));
    if (snap.exists()) return snap.data() as MarketplaceSettings;
    return {
      officeAddress: DEFAULT_OFFICE_ADDRESS,
      whatsappNumber: '',
      contactEmail: '',
      contactPhone: '',
      facebookUrl: '',
      instagramUrl: '',
      youtubeUrl: '',
      linkedinUrl: '',
    };
  } catch {
    return { officeAddress: DEFAULT_OFFICE_ADDRESS };
  }
}

export async function saveMarketplaceSettings(settings: MarketplaceSettings): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
    return;
  }
  try {
    await setDoc(
      doc(db, 'settings', 'marketplace'),
      stripUndefined({
        whatsappNumber: (settings.whatsappNumber ?? '').trim().slice(0, 24),
        contactEmail: (settings.contactEmail ?? '').trim().slice(0, 160),
        contactPhone: (settings.contactPhone ?? '').trim().slice(0, 24),
        bkashNumber: (settings.bkashNumber ?? '').trim().slice(0, 24),
        nagadNumber: (settings.nagadNumber ?? '').trim().slice(0, 24),
        rocketNumber: (settings.rocketNumber ?? '').trim().slice(0, 24),
        officeAddress: (settings.officeAddress || DEFAULT_OFFICE_ADDRESS).trim().slice(0, 240),
        facebookUrl: (settings.facebookUrl ?? '').trim().slice(0, 240),
        instagramUrl: (settings.instagramUrl ?? '').trim().slice(0, 240),
        youtubeUrl: (settings.youtubeUrl ?? '').trim().slice(0, 240),
        linkedinUrl: (settings.linkedinUrl ?? '').trim().slice(0, 240),
        tiktokUrl: (settings.tiktokUrl ?? '').trim().slice(0, 240),
        heroAnnouncement: (settings.heroAnnouncement ?? '').trim().slice(0, 160),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/marketplace');
  }
}

// ---------- Categories ----------
export async function fetchCategories(includeInactive = false, section?: string): Promise<CategoryItem[]> {
  if (await isMongoActive()) {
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
  try {
    const colRef = collection(db, 'categories');
    const q = includeInactive
      ? query(colRef, limit(100))
      : query(colRef, where('active', '==', true), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryItem, 'id'>) }))
      .filter((c) => !section || c.section === section)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    if (list.length > 0 || includeInactive) return list;
    return getPublicSeedCategories(section);
  } catch (err) {
    if (!includeInactive) return getPublicSeedCategories(section);
    handleFirestoreError(err, OperationType.LIST, 'categories');
  }
}

const ACCEPTED_IMAGE_EXTENSIONS = /\.(jpe?g|jfif|pjpeg|png|webp|gif|avif|heic|heif|bmp|tiff?)$/i;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবি পড়তে সমস্যা হয়েছে।'));
    reader.readAsDataURL(file);
  });
}

async function compressLargeImageIfNeeded(file: File): Promise<string> {
  const isHeic = /\.(heic|heif)$/i.test(file.name) || /^image\/(heic|heif)/i.test(file.type);
  if (isHeic || file.type === 'image/gif' || file.size <= 2.8 * 1024 * 1024) {
    return readFileAsDataUrl(file);
  }
  try {
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode_failed'));
        el.src = imgUrl;
      });
      const maxDim = 1920;
      let { naturalWidth: w, naturalHeight: h } = img;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return readFileAsDataUrl(file);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.86);
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  } catch {
    return readFileAsDataUrl(file);
  }
}

export async function uploadLocalImage(file: File): Promise<string> {
  const hasImageMime = Boolean(file.type && file.type.toLowerCase().startsWith('image/'));
  const hasImageExt = ACCEPTED_IMAGE_EXTENSIONS.test(file.name || '');
  if (!hasImageMime && !hasImageExt) {
    throw new Error('শুধুমাত্র ছবি ফাইল (JPG, PNG, WebP, GIF, AVIF, HEIC/HEIF, BMP, TIFF) আপলোড করা যাবে।');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('ছবির সাইজ সর্বোচ্চ ১০ MB হতে পারে।');
  }
  const dataUrl = await compressLargeImageIfNeeded(file);
  const res = await apiFetch<{ url: string }>('/api/upload', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, dataUrl }),
  });
  return res.url;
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
  if (await isMongoActive()) {
    const res = await apiFetch<{ id: string }>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.id;
  }
  const slug = sanitizeId(data.id || `${data.section}-${data.name}`);
  const id = slug || genId('cat');
  const ref = doc(db, 'categories', id);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        slug: id,
        name: data.name.trim().slice(0, 64),
        section: data.section,
        description: (data.description ?? '').trim().slice(0, 200),
        active: data.active,
        sortOrder: data.sortOrder,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        slug: id,
        name: data.name.trim().slice(0, 64),
        section: data.section,
        description: (data.description ?? '').trim().slice(0, 200),
        active: data.active,
        sortOrder: data.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return;
  }
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
  }
}

// ---------- Listings (Cars, Bikes, Properties) ----------
export async function fetchApprovedListings(category?: ListingCategory, maxItems = 60): Promise<ListingItem[]> {
  if (await isMongoActive()) {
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
  try {
    const constraints = category
      ? [where('status', 'in', ['approved', 'sold']), where('category', '==', category), limit(maxItems)]
      : [where('status', 'in', ['approved', 'sold']), limit(maxItems)];
    const snap = await getDocs(query(collection(db, 'listings'), ...constraints));
    const list = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ListingItem, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    if (list.length > 0) return list;
    return getPublicSeedListings(category).slice(0, maxItems);
  } catch {
    return getPublicSeedListings(category).slice(0, maxItems);
  }
}

export async function fetchListingById(id: string): Promise<ListingItem | null> {
  if (await isMongoActive()) {
    try {
      const item = await apiFetch<ListingItem>(`/api/listings/${encodeURIComponent(id)}`);
      return normalizeDate(item);
    } catch {
      return getPublicSeedListings().find((item) => item.id === id) || null;
    }
  }
  try {
    const snap = await getDoc(doc(db, 'listings', id));
    if (!snap.exists()) {
      return getPublicSeedListings().find((item) => item.id === id) || null;
    }
    return { id: snap.id, ...(snap.data() as Omit<ListingItem, 'id'>) };
  } catch {
    return getPublicSeedListings().find((item) => item.id === id) || null;
  }
}

export async function fetchSellerListings(ownerId: string): Promise<ListingItem[]> {
  if (await isMongoActive()) {
    const list = await apiFetch<ListingItem[]>('/api/listings?mine=true');
    return list.map(normalizeDate);
  }
  try {
    const snap = await getDocs(query(collection(db, 'listings'), where('ownerId', '==', ownerId), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ListingItem, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'listings');
  }
}

export async function fetchAllListingsAdmin(): Promise<ListingItem[]> {
  if (await isMongoActive()) {
    const list = await apiFetch<ListingItem[]>('/api/listings?all=true');
    return list.map(normalizeDate);
  }
  try {
    const snap = await getDocs(query(collection(db, 'listings'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ListingItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'listings');
  }
}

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

export async function createListing(input: CreateListingInput): Promise<string> {
  if (await isMongoActive()) {
    const created = await apiFetch<ListingItem>('/api/listings', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return created.id;
  }
  const id = genId('lst');
  const payload = stripUndefined({
    ownerId: input.ownerId,
    sellerName: input.sellerName.trim().slice(0, 80),
    sellerVerified: input.asAdminApproved ? Boolean(input.sellerVerified) : false,
    sellerWhatsapp: (input.sellerWhatsapp ?? '').trim().slice(0, 24),
    sellerPhone: (input.sellerPhone ?? '').trim().slice(0, 24),
    category: input.category,
    subCategory: (input.subCategory ?? '').trim().slice(0, 64),
    title: input.title.trim().slice(0, 120),
    brand: (input.brand ?? '').trim().slice(0, 64),
    model: (input.model ?? '').trim().slice(0, 64),
    year: input.year,
    price: Number(input.price),
    negotiable: input.negotiable,
    location: input.location.trim().slice(0, 100),
    description: input.description.trim().slice(0, 2000),
    images: input.images.filter(Boolean).slice(0, 8),
    specs: stripUndefined(input.specs as Record<string, unknown>),
    status: input.asAdminApproved ? 'approved' : 'pending',
    featured: input.asAdminApproved ? Boolean(input.featured) : false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'listings', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `listings/${id}`);
  }
}

export async function updateSellerListing(
  id: string,
  input: Partial<Omit<CreateListingInput, 'ownerId' | 'asAdminApproved' | 'featured' | 'sellerVerified'>>
): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/listings/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return;
  }
  const payload: Record<string, unknown> = { status: 'pending', updatedAt: serverTimestamp() };
  if (input.sellerName !== undefined) payload.sellerName = input.sellerName.trim().slice(0, 80);
  if (input.sellerWhatsapp !== undefined) payload.sellerWhatsapp = input.sellerWhatsapp.trim().slice(0, 24);
  if (input.sellerPhone !== undefined) payload.sellerPhone = input.sellerPhone.trim().slice(0, 24);
  if (input.category !== undefined) payload.category = input.category;
  if (input.subCategory !== undefined) payload.subCategory = input.subCategory.trim().slice(0, 64);
  if (input.title !== undefined) payload.title = input.title.trim().slice(0, 120);
  if (input.brand !== undefined) payload.brand = input.brand.trim().slice(0, 64);
  if (input.model !== undefined) payload.model = input.model.trim().slice(0, 64);
  if (input.year !== undefined) payload.year = input.year;
  if (input.price !== undefined) payload.price = Number(input.price);
  if (input.negotiable !== undefined) payload.negotiable = input.negotiable;
  if (input.location !== undefined) payload.location = input.location.trim().slice(0, 100);
  if (input.description !== undefined) payload.description = input.description.trim().slice(0, 2000);
  if (input.images !== undefined) payload.images = input.images.filter(Boolean).slice(0, 8);
  if (input.specs !== undefined) payload.specs = stripUndefined(input.specs as Record<string, unknown>);

  try {
    await updateDoc(doc(db, 'listings', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `listings/${id}`);
  }
}

export async function adminUpdateListingStatus(
  id: string,
  updates: { status?: ListingStatus; featured?: boolean; sellerVerified?: boolean }
): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/listings/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return;
  }
  try {
    await updateDoc(doc(db, 'listings', id), stripUndefined({ ...updates, updatedAt: serverTimestamp() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `listings/${id}`);
  }
}

export async function toggleSellerListingSold(id: string, nextStatus: 'sold' | 'approved'): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/listings/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus }),
    });
    return;
  }
  try {
    await updateDoc(doc(db, 'listings', id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `listings/${id}`);
  }
}

export async function deleteListing(id: string): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return;
  }
  try {
    await deleteDoc(doc(db, 'listings', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `listings/${id}`);
  }
}

// ---------- Accessories ----------
export async function fetchAccessories(includeInactive = false): Promise<AccessoryItem[]> {
  if (await isMongoActive()) {
    try {
      const list = await apiFetch<AccessoryItem[]>(`/api/accessories${includeInactive ? '?all=true' : ''}`);
      if (list.length > 0 || includeInactive) return list.map(normalizeDate);
      return getPublicSeedAccessories();
    } catch {
      return includeInactive ? [] : getPublicSeedAccessories();
    }
  }
  try {
    const q = includeInactive
      ? query(collection(db, 'accessories'), limit(100))
      : query(collection(db, 'accessories'), where('active', '==', true), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AccessoryItem, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    if (list.length > 0 || includeInactive) return list;
    return getPublicSeedAccessories();
  } catch (err) {
    if (!includeInactive) return getPublicSeedAccessories();
    handleFirestoreError(err, OperationType.LIST, 'accessories');
  }
}

export async function fetchAccessoryById(id: string): Promise<AccessoryItem | null> {
  if (await isMongoActive()) {
    try {
      const item = await apiFetch<AccessoryItem>(`/api/accessories/${encodeURIComponent(id)}`);
      return normalizeDate(item);
    } catch {
      return getPublicSeedAccessories().find((a) => a.id === id) || null;
    }
  }
  try {
    const snap = await getDoc(doc(db, 'accessories', id));
    if (!snap.exists()) {
      return getPublicSeedAccessories().find((a) => a.id === id) || null;
    }
    return { id: snap.id, ...(snap.data() as Omit<AccessoryItem, 'id'>) };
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
  if (await isMongoActive()) {
    const res = await apiFetch<AccessoryItem>('/api/accessories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.id;
  }
  const id = data.id || genId('acc');
  const basePayload = stripUndefined({
    sku: data.sku.trim().slice(0, 40),
    title: data.title.trim().slice(0, 120),
    category: data.category.trim().slice(0, 64),
    brand: (data.brand ?? '').trim().slice(0, 64),
    price: Number(data.price),
    compareAtPrice: data.compareAtPrice && data.compareAtPrice > 0 ? Number(data.compareAtPrice) : undefined,
    stock: Math.max(0, Math.floor(Number(data.stock))),
    description: data.description.trim().slice(0, 1500),
    images: data.images.filter(Boolean).slice(0, 6),
    rating: Math.min(5, Math.max(0, data.rating ?? 4.7)),
    featured: data.featured,
    active: data.active,
    updatedAt: serverTimestamp(),
  });
  try {
    if (data.id) {
      await updateDoc(doc(db, 'accessories', id), basePayload);
    } else {
      await setDoc(doc(db, 'accessories', id), { ...basePayload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `accessories/${id}`);
  }
}

export async function fetchSellerAccessories(): Promise<AccessoryItem[]> {
  if (await isMongoActive()) {
    return apiFetch<AccessoryItem[]>('/api/accessories?mine=true');
  }
  return [];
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
  if (await isMongoActive()) {
    await apiFetch(`/api/accessories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return;
  }
}

export async function deleteAccessory(id: string): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/accessories/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return;
  }
  try {
    await deleteDoc(doc(db, 'accessories', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `accessories/${id}`);
  }
}

// ---------- Orders ----------
export async function createOrderWithItems(input: {
  userId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  paymentMethod: PaymentMethod;
  senderNumber?: string;
  transactionId?: string;
  paymentScreenshot?: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  notes?: string;
  items: OrderItem[];
}): Promise<string> {
  if (await isMongoActive()) {
    const res = await apiFetch<OrderRecord>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        shippingAddress: input.shippingAddress,
        city: input.city,
        paymentMethod: input.paymentMethod,
        senderNumber: input.senderNumber,
        transactionId: input.transactionId,
        paymentScreenshot: input.paymentScreenshot,
        notes: input.notes,
        items: input.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      }),
    });
    return res.id;
  }

  const orderId = genId('ord');
  const itemCount = input.items.reduce((sum, i) => sum + i.quantity, 0);
  const paymentStatus = input.paymentMethod === 'cod' ? 'awaiting_cod' : 'pending_gateway';
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'orders', orderId),
      stripUndefined({
        userId: input.userId,
        customerName: input.customerName.trim().slice(0, 80),
        customerPhone: input.customerPhone.trim().slice(0, 24),
        shippingAddress: input.shippingAddress.trim().slice(0, 240),
        city: input.city.trim().slice(0, 64),
        paymentMethod: input.paymentMethod,
        paymentStatus,
        orderStatus: 'pending',
        itemCount,
        subtotal: Math.round(input.subtotal),
        deliveryFee: Math.round(input.deliveryFee),
        total: Math.round(input.total),
        notes: (input.notes ?? '').trim().slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    input.items.forEach((item, idx) => {
      batch.set(
        doc(db, 'orders', orderId, 'items', `item_${idx}_${sanitizeId(item.productId)}`),
        stripUndefined({
          productId: item.productId,
          title: item.title.trim().slice(0, 120),
          price: Math.round(item.price),
          quantity: item.quantity,
          image: (item.image ?? '').slice(0, 500),
        })
      );
    });
    await batch.commit();
    return orderId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function fetchUserOrders(userId: string): Promise<OrderRecord[]> {
  if (await isMongoActive()) {
    const list = await apiFetch<OrderRecord[]>('/api/orders');
    return list.map(normalizeDate);
  }
  try {
    const snap = await getDocs(query(collection(db, 'orders'), where('userId', '==', userId), limit(50)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function fetchOrderItems(orderId: string): Promise<OrderItem[]> {
  if (await isMongoActive()) {
    return apiFetch<OrderItem[]>(`/api/orders/${encodeURIComponent(orderId)}/items`);
  }
  try {
    const snap = await getDocs(query(collection(db, 'orders', orderId, 'items'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `orders/${orderId}/items`);
  }
}

export async function fetchAllOrdersAdmin(): Promise<OrderRecord[]> {
  if (await isMongoActive()) {
    const list = await apiFetch<OrderRecord[]>('/api/orders?all=true');
    return list.map(normalizeDate);
  }
  try {
    const snap = await getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function cancelOwnOrder(orderId: string): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      body: JSON.stringify({ orderStatus: 'cancelled' }),
    });
    return;
  }
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminUpdateOrderStatus(
  orderId: string,
  orderStatus: OrderStatus,
  paymentStatus?: string
): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      body: JSON.stringify(paymentStatus ? { orderStatus, paymentStatus } : { orderStatus }),
    });
    return;
  }
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// ---------- Wishlists ----------
export async function fetchUserWishlist(userId: string): Promise<WishlistRecord[]> {
  if (await isMongoActive()) {
    const list = await apiFetch<WishlistRecord[]>('/api/wishlists');
    return list.map(normalizeDate);
  }
  try {
    const snap = await getDocs(query(collection(db, 'wishlists'), where('userId', '==', userId), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WishlistRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'wishlists');
  }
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
  if (await isMongoActive()) {
    return apiFetch<WishlistRecord>('/api/wishlists', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
  const id = `${input.userId}_${input.itemId}`.slice(0, 128);
  const payload = stripUndefined({
    userId: input.userId,
    itemId: input.itemId,
    itemType: input.itemType,
    title: input.title.trim().slice(0, 120),
    price: Number(input.price),
    image: (input.image ?? '').slice(0, 500),
    location: (input.location ?? '').slice(0, 100),
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'wishlists', id), payload);
    return { id, ...input };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `wishlists/${id}`);
  }
}

export async function removeFromWishlist(wishlistDocId: string): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/wishlists/${encodeURIComponent(wishlistDocId)}`, { method: 'DELETE' });
    return;
  }
  try {
    await deleteDoc(doc(db, 'wishlists', wishlistDocId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `wishlists/${wishlistDocId}`);
  }
}

// ---------- Reviews ----------
export async function fetchPublishedReviews(includeHidden = false): Promise<ReviewRecord[]> {
  if (await isMongoActive()) {
    try {
      const list = await apiFetch<ReviewRecord[]>(`/api/reviews${includeHidden ? '?all=true' : ''}`);
      if (list.length > 0 || includeHidden) return list.map(normalizeDate);
      return getPublicSeedReviews();
    } catch {
      return includeHidden ? [] : getPublicSeedReviews();
    }
  }
  try {
    const q = includeHidden
      ? query(collection(db, 'reviews'), limit(100))
      : query(collection(db, 'reviews'), where('status', '==', 'published'), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    if (list.length > 0 || includeHidden) return list;
    return getPublicSeedReviews();
  } catch (err) {
    if (!includeHidden) return getPublicSeedReviews();
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function submitReview(input: {
  userId: string;
  authorName: string;
  rating: number;
  itemContext?: string;
  location?: string;
  comment: string;
  photoUrl?: string;
  authorPhoto?: string;
}): Promise<string> {
  if (await isMongoActive()) {
    const res = await apiFetch<ReviewRecord>('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.id;
  }
  const id = genId('rev');
  try {
    await setDoc(
      doc(db, 'reviews', id),
      stripUndefined({
        userId: input.userId,
        authorName: input.authorName.trim().slice(0, 80),
        rating: Math.min(5, Math.max(1, Math.round(input.rating))),
        itemContext: (input.itemContext ?? '').trim().slice(0, 100),
        location: (input.location ?? '').trim().slice(0, 80),
        comment: input.comment.trim().slice(0, 600),
        photoUrl: (input.photoUrl ?? '').trim().slice(0, 500),
        authorPhoto: (input.authorPhoto ?? '').trim().slice(0, 500),
        verified: false,
        status: 'published',
        createdAt: serverTimestamp(),
      })
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
  }
}

export async function updateOwnReview(
  id: string,
  updates: {
    authorName: string;
    rating: number;
    itemContext?: string;
    location?: string;
    comment: string;
    photoUrl?: string;
  }
): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/reviews/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return;
  }
  try {
    await updateDoc(
      doc(db, 'reviews', id),
      stripUndefined({
        authorName: updates.authorName.trim().slice(0, 80),
        rating: Math.min(5, Math.max(1, Math.round(updates.rating))),
        itemContext: (updates.itemContext ?? '').trim().slice(0, 100),
        location: (updates.location ?? '').trim().slice(0, 80),
        comment: updates.comment.trim().slice(0, 600),
        photoUrl: (updates.photoUrl ?? '').trim().slice(0, 500),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${id}`);
  }
}

export async function adminUpdateReview(
  id: string,
  updates: { status?: 'published' | 'hidden'; verified?: boolean }
): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/reviews/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return;
  }
  try {
    await updateDoc(doc(db, 'reviews', id), stripUndefined(updates));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${id}`);
  }
}

export async function adminDeleteReview(id: string): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return;
  }
  try {
    await deleteDoc(doc(db, 'reviews', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reviews/${id}`);
  }
}

// ---------- Inquiries ----------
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
  if (await isMongoActive()) {
    const res = await apiFetch<InquiryRecord>('/api/inquiries', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.id;
  }
  const id = genId('inq');
  try {
    await setDoc(
      doc(db, 'inquiries', id),
      stripUndefined({
        senderId: input.senderId,
        recipientId: input.recipientId,
        listingId: input.listingId,
        listingTitle: input.listingTitle?.slice(0, 120),
        name: input.name.trim().slice(0, 80),
        phone: (input.phone ?? '').trim().slice(0, 24),
        email: (input.email ?? '').trim().slice(0, 160),
        message: input.message.trim().slice(0, 1000),
        status: 'new',
        createdAt: serverTimestamp(),
      })
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `inquiries/${id}`);
  }
}

export async function fetchMyInquiries(recipientId: string): Promise<InquiryRecord[]> {
  if (await isMongoActive()) {
    const list = await apiFetch<InquiryRecord[]>('/api/inquiries');
    return list.map(normalizeDate);
  }
  try {
    const snap = await getDocs(query(collection(db, 'inquiries'), where('recipientId', '==', recipientId), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<InquiryRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'inquiries');
  }
}

export async function fetchAllInquiriesAdmin(): Promise<InquiryRecord[]> {
  if (await isMongoActive()) {
    const list = await apiFetch<InquiryRecord[]>('/api/inquiries?all=true');
    return list.map(normalizeDate);
  }
  try {
    const snap = await getDocs(query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InquiryRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'inquiries');
  }
}

export async function updateInquiryStatus(id: string, status: 'new' | 'read' | 'resolved'): Promise<void> {
  if (await isMongoActive()) {
    await apiFetch(`/api/inquiries/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    return;
  }
  try {
    await updateDoc(doc(db, 'inquiries', id), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inquiries/${id}`);
  }
}

// ---------- Starter Catalog Seeder (12 Cars + All Categories + Users + Inquiries + Orders) ----------
export async function seedStarterCatalog(adminUid: string, adminName: string): Promise<number> {
  if (await isMongoActive()) {
    const res = await apiFetch<{ seeded: number }>('/api/admin/seed', { method: 'POST' });
    return res.seeded;
  }

  const now = serverTimestamp();
  const safeSellerName = (adminName || 'CarNhomes Official').trim().slice(0, 80);

  // Read existing document IDs so re-seeding skips existing docs and preserves immutable createdAt
  const [catSnap, lstSnap, accSnap, revSnap, usrSnap, pubSnap, inqSnap, ordSnap, vidSnap] = await Promise.all([
    getDocs(query(collection(db, 'categories'), limit(200))),
    getDocs(query(collection(db, 'listings'), limit(200))),
    getDocs(query(collection(db, 'accessories'), limit(200))),
    getDocs(query(collection(db, 'reviews'), limit(200))),
    getDocs(query(collection(db, 'users'), limit(200))),
    getDocs(query(collection(db, 'publicProfiles'), limit(200))),
    getDocs(query(collection(db, 'inquiries'), limit(200))),
    getDocs(query(collection(db, 'orders'), limit(200))),
    getDocs(query(collection(db, 'videos'), limit(200))),
  ]);

  const existingCats = new Set(catSnap.docs.map((d) => d.id));
  const existingListings = new Set(lstSnap.docs.map((d) => d.id));
  const existingAcc = new Set(accSnap.docs.map((d) => d.id));
  const existingRev = new Set(revSnap.docs.map((d) => d.id));
  const existingUsers = new Set(usrSnap.docs.map((d) => d.id));
  const existingPub = new Set(pubSnap.docs.map((d) => d.id));
  const existingInq = new Set(inqSnap.docs.map((d) => d.id));
  const existingOrd = new Set(ordSnap.docs.map((d) => d.id));
  const existingVid = new Set(vidSnap.docs.map((d) => d.id));

  const batch = writeBatch(db);
  let count = 0;

  try {
    batch.set(doc(db, 'settings', 'marketplace'), {
      officeAddress: DEFAULT_OFFICE_ADDRESS,
      whatsappNumber: '',
      contactEmail: '',
      contactPhone: '',
      facebookUrl: '',
      instagramUrl: '',
      youtubeUrl: '',
      linkedinUrl: '',
      tiktokUrl: '',
      heroAnnouncement: 'Verified listings reviewed by CarNhomes moderators before publishing.',
      updatedAt: now,
    });
    count += 1;

    for (const cat of SEED_CATEGORIES) {
      if (existingCats.has(cat.slug)) continue;
      batch.set(doc(db, 'categories', cat.slug), {
        slug: cat.slug,
        name: cat.name,
        section: cat.section,
        description: cat.description,
        sortOrder: cat.sortOrder,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
      count += 1;
    }

    for (const item of [...SEED_CARS, ...SEED_BIKES, ...SEED_PROPERTIES]) {
      if (existingListings.has(item.id)) continue;
      batch.set(doc(db, 'listings', item.id), {
        ownerId: adminUid,
        sellerName: safeSellerName,
        sellerVerified: true,
        category: item.category,
        subCategory: item.subCategory,
        title: item.title,
        brand: item.brand || '',
        model: item.model || '',
        year: item.year || 2025,
        price: item.price,
        negotiable: item.negotiable,
        location: item.location,
        description: item.description,
        images: item.images,
        specs: item.specs,
        status: 'approved',
        featured: item.featured,
        createdAt: now,
        updatedAt: now,
      });
      count += 1;
    }

    for (const acc of SEED_ACCESSORIES) {
      if (existingAcc.has(acc.id)) continue;
      const { id: accId, ...accData } = acc;
      batch.set(
        doc(db, 'accessories', accId),
        stripUndefined({
          ...accData,
          active: true,
          createdAt: now,
          updatedAt: now,
        })
      );
      count += 1;
    }

    for (const rev of SEED_REVIEWS) {
      if (existingRev.has(rev.id)) continue;
      const { id: revId, ...revData } = rev;
      batch.set(
        doc(db, 'reviews', revId),
        stripUndefined({
          userId: adminUid,
          ...revData,
          status: 'published',
          createdAt: now,
        })
      );
      count += 1;
    }

    for (const u of SEED_USERS) {
      if (!existingUsers.has(u.uid)) {
        batch.set(doc(db, 'users', u.uid), {
          uid: u.uid,
          displayName: u.displayName,
          email: u.email,
          phone: u.phone,
          address: u.address,
          city: u.city,
          businessName: u.businessName,
          photoURL: u.photoURL,
          role: u.role,
          status: u.status,
          createdAt: now,
          updatedAt: now,
        });
        count += 1;
      }
      if (!existingPub.has(u.uid)) {
        batch.set(doc(db, 'publicProfiles', u.uid), {
          uid: u.uid,
          displayName: u.displayName,
          businessName: u.businessName,
          location: u.city,
          photoURL: u.photoURL,
          verifiedSeller: u.verifiedSeller,
          createdAt: now,
          updatedAt: now,
        });
        count += 1;
      }
    }

    for (const inq of SEED_INQUIRIES) {
      if (existingInq.has(inq.id)) continue;
      batch.set(
        doc(db, 'inquiries', inq.id),
        stripUndefined({
          senderId: 'senderId' in inq ? inq.senderId : undefined,
          recipientId: inq.recipientId,
          listingId: 'listingId' in inq ? inq.listingId : undefined,
          listingTitle: 'listingTitle' in inq ? inq.listingTitle : undefined,
          name: inq.name,
          phone: inq.phone,
          email: inq.email,
          message: inq.message,
          status: inq.status,
          createdAt: now,
        })
      );
      count += 1;
    }

    for (const ord of SEED_ORDERS) {
      if (existingOrd.has(ord.id)) continue;
      batch.set(
        doc(db, 'orders', ord.id),
        stripUndefined({
          userId: ord.userId,
          customerName: ord.customerName,
          customerPhone: ord.customerPhone,
          shippingAddress: ord.shippingAddress,
          city: ord.city,
          paymentMethod: ord.paymentMethod,
          paymentStatus: ord.paymentStatus,
          orderStatus: ord.orderStatus,
          itemCount: ord.itemCount,
          subtotal: ord.subtotal,
          deliveryFee: ord.deliveryFee,
          total: ord.total,
          notes: ord.notes,
          createdAt: now,
          updatedAt: now,
        })
      );
      ord.items.forEach((item, idx) => {
        batch.set(
          doc(db, 'orders', ord.id, 'items', `item_${idx}_${sanitizeId(item.productId)}`),
          {
            productId: item.productId,
            title: item.title,
            price: item.price,
            quantity: item.quantity,
            image: item.image,
          }
        );
      });
      count += 1;
    }

    for (const vid of SEED_VIDEOS) {
      if (existingVid.has(vid.id)) continue;
      const { id: vidId, ...vidData } = vid;
      batch.set(
        doc(db, 'videos', vidId),
        stripUndefined({
          ...vidData,
          createdAt: now,
          updatedAt: now,
        })
      );
      count += 1;
    }

    await batch.commit();
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_starter_catalog');
  }
}

// ---------- Dynamic Videos ----------
export async function fetchVideos(includeInactive = false): Promise<VideoRecord[]> {
  if (await isMongoActive()) {
    try {
      const list = await apiFetch<VideoRecord[]>(`/api/videos${includeInactive ? '?all=true' : ''}`);
      if (list.length > 0 || includeInactive) return list.map(normalizeDate);
      return getPublicSeedVideos();
    } catch {
      return includeInactive ? [] : getPublicSeedVideos();
    }
  }
  try {
    const q = includeInactive
      ? query(collection(db, 'videos'), limit(100))
      : query(collection(db, 'videos'), where('active', '==', true), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<VideoRecord, 'id'>) }))
      .sort((a, b) => Number(b.featured) - Number(a.featured) || (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    if (list.length > 0 || includeInactive) return list;
    return getPublicSeedVideos();
  } catch (err) {
    if (!includeInactive) return getPublicSeedVideos();
    handleFirestoreError(err, OperationType.LIST, 'videos');
  }
}

export async function saveVideo(data: {
  id?: string;
  category: VideoRecord['category'];
  title: string;
  summary: string;
  videoUrl?: string;
  thumbnail: string;
  duration?: string;
  viewsLabel?: string;
  highlights?: string[];
  featured: boolean;
  active: boolean;
}): Promise<string> {
  if (await isMongoActive()) {
    if (data.id) {
      await apiFetch(`/api/videos/${encodeURIComponent(data.id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      return data.id;
    }
    const created = await apiFetch<VideoRecord>('/api/videos', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return created.id;
  }
  const id = data.id || genId('vid');
  const basePayload = stripUndefined({
    category: data.category,
    title: data.title.trim().slice(0, 160),
    summary: data.summary.trim().slice(0, 600),
    videoUrl: (data.videoUrl ?? '').trim().slice(0, 500),
    thumbnail: data.thumbnail.trim().slice(0, 500),
    duration: (data.duration ?? '').trim().slice(0, 24),
    viewsLabel: (data.viewsLabel ?? '').trim().slice(0, 40),
    highlights: (data.highlights ?? []).map((h) => h.trim()).filter(Boolean).slice(0, 6),
    featured: data.featured,
    active: data.active,
    updatedAt: serverTimestamp(),
  });
  try {
    if (data.id) {
      await updateDoc(doc(db, 'videos', id), basePayload);
    } else {
      await setDoc(doc(db, 'videos', id), { ...basePayload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `videos/${id}`);
  }
}

export async function deleteVideo(
  id: string,
  deleteFromYoutube = false
): Promise<{ deleted: boolean; youtubeDeleted?: boolean; youtubeError?: string }> {
  if (await isMongoActive()) {
    const qs = deleteFromYoutube ? '?deleteFromYoutube=true' : '';
    return apiFetch<{ deleted: boolean; youtubeDeleted?: boolean; youtubeError?: string }>(
      `/api/videos/${encodeURIComponent(id)}${qs}`,
      { method: 'DELETE' }
    );
  }
  try {
    await deleteDoc(doc(db, 'videos', id));
    return { deleted: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `videos/${id}`);
  }
}

export async function reconnectMongoAdmin(): Promise<DbStatusInfo> {
  const data = await apiFetch<DbStatusInfo>('/api/db/reconnect', { method: 'POST' });
  cachedMongoConnected = data.mongoConnected;
  return data;
}

export interface MediaStatusInfo {
  image: {
    activeProvider: 'imgbb' | 's3' | 'mongo';
    providers: Record<'imgbb' | 's3' | 'mongo', { configured: boolean; label: string }>;
  };
  video: {
    activeProvider: 'youtube' | 's3';
    providers: {
      youtube: {
        configured: boolean;
        connected: boolean;
        channelId: string;
        channelTitle: string;
        channelThumbnail: string;
        label: string;
      };
      s3: { configured: boolean; label: string };
    };
  };
}

export async function fetchMediaStatus(): Promise<MediaStatusInfo> {
  return apiFetch<MediaStatusInfo>('/api/media/status');
}

export async function getYouTubeConnectUrl(): Promise<{ authUrl: string; state: string }> {
  return apiFetch<{ authUrl: string; state: string }>('/api/media/youtube/connect');
}

export async function disconnectYouTubeChannel(): Promise<void> {
  await apiFetch('/api/media/youtube/disconnect', { method: 'POST' });
}

export async function createVideoUploadSession(payload: {
  title: string;
  description?: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  privacyStatus?: 'public' | 'unlisted' | 'private';
}): Promise<{
  provider: 'youtube' | 's3';
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  publicUrl?: string;
  expiresInSeconds: number;
}> {
  return apiFetch('/api/media/video/upload-session', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
