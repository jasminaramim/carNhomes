import { z } from 'zod';

export const ADMIN_EMAIL = 'masumranaakash1@gmail.com';

export const STUDIO_IMAGES = {
  heroBanner: '/assets/herosectionImage.png',
  carSuvRed: '/src/assets/images/car_suv_red_1797679998900.jpg',
  carSedanWhite: '/src/assets/images/car_sedan_white_1797680000326.jpg',
  bikeSport: '/src/assets/images/bike_sport_showcase_1797679999193.jpg',
  propertyApartment: '/src/assets/images/property_modern_apartment_1797679999915.jpg',
  accessoryHelmetKit: '/src/assets/images/accessory_helmet_kit_1797679999231.jpg',
};

export const BANGLADESH_LOCATIONS = [
  'Rampura, Dhaka',
  'Gulshan, Dhaka',
  'Banani, Dhaka',
  'Dhanmondi, Dhaka',
  'Uttara, Dhaka',
  'Mirpur, Dhaka',
  'Bashundhara R/A, Dhaka',
  'Badda, Dhaka',
  'Mohammadpur, Dhaka',
  'Motijheel, Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Gazipur',
  'Narayanganj',
];

export const POPULAR_BRANDS = [
  { name: 'Toyota', mark: 'TOYOTA', logo: '/assets/brands/toyota.png' },
  { name: 'Nissan', mark: 'NISSAN', logo: '/assets/brands/nissan.png' },
  { name: 'Honda', mark: 'HONDA', logo: '/assets/brands/honda.png' },
  { name: 'Mazda', mark: 'MAZDA', logo: '/assets/brands/mazda.png' },
  { name: 'Kia', mark: 'KIA', logo: '/assets/brands/kia.png' },
  { name: 'Mercedes-Benz', mark: 'MERCEDES', logo: '/assets/brands/mercedes-benz.png' },
  { name: 'Mitsubishi', mark: 'MITSUBISHI', logo: '/assets/brands/mitsubishi.png' },
  { name: 'Hyundai', mark: 'HYUNDAI', logo: '/assets/brands/hyundai.png' },
];

export function formatBDT(amount: number): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  try {
    return `৳ ${num.toLocaleString('en-IN')}`;
  } catch {
    return `৳ ${num.toLocaleString()}`;
  }
}

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function buildWhatsappUrl(phone: string | undefined, message: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length < 10) return null;
  const normalized = digits.startsWith('01') && digits.length === 11 ? `88${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function buildTelUrl(phone: string | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.replace(/\+/g, '').length < 7) return null;
  return `tel:${digits}`;
}

export function isValidHttpOrAssetUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/api/uploads/') ||
    trimmed.startsWith('/uploads/')
  ) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getYouTubeEmbedUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0];
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      }
    }
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube.com/embed/${videoId}`;
    }
  } catch {
    return null;
  }
  return null;
}

export function parseFirestoreError(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed.error) return parsed.error;
    } catch {
      return err.message;
    }
    return err.message;
  }
  return 'কিছু একটি সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
}

export function formatTimestamp(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'এইমাত্র';
  try {
    return ts.toDate().toLocaleDateString('bn-BD', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export const listingSchema = z.object({
  category: z.enum(['cars', 'bikes', 'properties']),
  subCategory: z.string().max(64).optional(),
  title: z.string().trim().min(3, 'শিরোনাম কমপক্ষে ৩ অক্ষরের হতে হবে').max(120),
  brand: z.string().trim().max(64).optional(),
  model: z.string().trim().max(64).optional(),
  year: z.number().min(1950).max(2030).optional(),
  price: z.number().min(0, 'দাম শূন্য বা তার বেশি হতে হবে').max(5000000000),
  negotiable: z.boolean(),
  location: z.string().trim().min(2, 'অবস্থান উল্লেখ করা আবশ্যক').max(100),
  description: z.string().trim().min(10, 'বিবরণ কমপক্ষে ১০ অক্ষরের হতে হবে').max(2000),
  sellerWhatsapp: z.string().trim().max(24).optional(),
  sellerPhone: z.string().trim().max(24).optional(),
});

export const accessorySchema = z.object({
  sku: z.string().trim().min(2).max(40),
  title: z.string().trim().min(3).max(120),
  category: z.string().trim().min(2).max(64),
  brand: z.string().trim().max(64).optional(),
  price: z.number().min(0).max(10000000),
  compareAtPrice: z.number().min(0).max(10000000).optional(),
  stock: z.number().int().min(0).max(100000),
  description: z.string().trim().min(5).max(1500),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'পূর্ণ নাম আবশ্যক').max(80),
  customerPhone: z.string().trim().min(7, 'সঠিক মোবাইল নম্বর দিন').max(24),
  shippingAddress: z.string().trim().min(5, 'ডেলিভারি ঠিকানা আবশ্যক').max(240),
  city: z.string().trim().min(2, 'শহরের নাম আবশ্যক').max(64),
  paymentMethod: z.enum(['cod', 'bkash', 'nagad', 'rocket', 'card']),
  notes: z.string().trim().max(400).optional(),
});

export const reviewSchema = z.object({
  authorName: z.string().trim().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  itemContext: z.string().trim().max(100).optional(),
  location: z.string().trim().max(80).optional(),
  comment: z.string().trim().min(10, 'অনুগ্রহ করে কমপক্ষে ১০ অক্ষর লিখুন').max(600),
  photoUrl: z.string().trim().max(500).optional(),
});

export const inquirySchema = z.object({
  name: z.string().trim().min(2, 'নাম আবশ্যক').max(80),
  phone: z.string().trim().max(24).optional(),
  email: z.string().trim().max(160).optional(),
  message: z.string().trim().min(5, 'বার্তা কমপক্ষে ৫ অক্ষরের হতে হবে').max(1000),
});

export const DEFAULT_OFFICE_ADDRESS = '৩৭ নং বাগিচারটেক, রামপুরা, ঢাকা, বাংলাদেশ';
