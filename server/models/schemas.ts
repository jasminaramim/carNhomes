import { z } from 'zod';

export const loginInputSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

export const registerInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128),
});

export const otpRequestSchema = z.object({
  email: z.string().trim().email().max(160),
  purpose: z.enum(['signup', 'reset']).default('reset'),
});

export const otpVerifySchema = z.object({
  email: z.string().trim().email().max(160),
  purpose: z.enum(['signup', 'reset']).default('signup'),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits.'),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email().max(160),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits.'),
  newPassword: z.string().min(6).max(128),
});

export const uploadInputSchema = z.object({
  filename: z.string().max(160).optional(),
  dataUrl: z.string().min(20).max(8_000_000),
});

export const listingInputSchema = z.object({
  category: z.enum(['cars', 'bikes', 'properties']),
  subCategory: z.string().max(64).optional(),
  title: z.string().trim().min(3).max(120),
  brand: z.string().max(64).optional(),
  model: z.string().max(64).optional(),
  year: z.number().min(1950).max(2030).optional(),
  price: z.number().min(0).max(5000000000),
  negotiable: z.boolean(),
  location: z.string().trim().min(2).max(100),
  description: z.string().trim().min(10).max(2000),
  sellerName: z.string().max(80).optional(),
  sellerWhatsapp: z.string().max(24).optional(),
  sellerPhone: z.string().max(24).optional(),
  images: z.array(z.string()).max(8).optional(),
  specs: z.record(z.string(), z.string().max(80)).optional(),
});

export const categoryInputSchema = z.object({
  id: z.string().max(64).optional(),
  name: z.string().trim().min(1).max(64),
  section: z.enum(['cars', 'bikes', 'properties', 'accessories']),
  description: z.string().max(200).optional(),
  image: z.string().max(500).optional(),
  active: z.boolean().default(true),
  sortOrder: z.number().min(0).max(9999).default(1),
});

export const accessoryInputSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  title: z.string().trim().min(3).max(120),
  category: z.string().trim().min(2).max(64),
  brand: z.string().max(64).optional(),
  price: z.number().min(0).max(10000000),
  compareAtPrice: z.number().min(0).max(10000000).optional(),
  stock: z.number().int().min(0).max(100000),
  description: z.string().trim().min(5).max(1500),
  images: z.array(z.string()).max(6).optional(),
  rating: z.number().min(0).max(5).optional(),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
});

export const videoInputSchema = z.object({
  id: z.string().max(128).optional(),
  category: z.enum(['cars', 'bikes', 'properties', 'accessories']),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(600),
  videoUrl: z.string().max(500).optional(),
  thumbnail: z.string().trim().min(3).max(500),
  duration: z.string().max(24).optional(),
  viewsLabel: z.string().max(40).optional(),
  highlights: z.array(z.string().max(160)).max(6).optional(),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
});

export const orderInputSchema = z.object({
  customerName: z.string().trim().min(2).max(80),
  customerPhone: z.string().trim().min(7).max(24),
  shippingAddress: z.string().trim().min(5).max(240),
  city: z.string().trim().min(2).max(64),
  paymentMethod: z.enum(['cod', 'bkash', 'nagad', 'rocket', 'card']),
  senderNumber: z.string().trim().max(24).optional(),
  transactionId: z.string().trim().max(80).optional(),
  paymentScreenshot: z.string().trim().max(500).optional(),
  notes: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(128),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1)
    .max(50),
});
