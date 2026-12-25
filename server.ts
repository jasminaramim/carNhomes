import express, { Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { Binary } from 'mongodb';
import { connectMongo, disconnectFromMongoDB, getDb, getMongoStatus, seedMongoCatalog } from './server/mongo.ts';
import { AuthRequest, optionalAuth, requireAdmin, requireAuth } from './server/authMiddleware.ts';
import { DEFAULT_OFFICE_ADDRESS } from './server/seedData.ts';
import {
  getConfiguredAdminEmail,
  hashPassword,
  signSessionToken,
  verifyPassword,
} from './server/localAuth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '10mb' }));

// Serve locally uploaded images from public/uploads/ (local dev / non-serverless)
const uploadsDir = path.resolve(__dirname, 'public/uploads');
if (!process.env.VERCEL) {
  try {
    fs.mkdirSync(uploadsDir, { recursive: true });
    app.use('/uploads', express.static(uploadsDir));
  } catch {
    // Ignore read-only filesystem errors in serverless environments
  }
}

// Lazily connect to MongoDB on serverless cold starts
let mongoInitPromise: Promise<unknown> | null = null;
app.use('/api', async (_req, _res, next) => {
  if (!getDb()) {
    if (!mongoInitPromise) {
      mongoInitPromise = connectMongo()
        .then(() => ensureAdminAccount())
        .finally(() => {
          mongoInitPromise = null;
        });
    }
    try {
      await mongoInitPromise;
    } catch {
      // Handled per-route via ensureMongo()
    }
  }
  next();
});

// Helper to ensure MongoDB is ready
function ensureMongo(res: Response) {
  const db = getDb();
  if (!db) {
    res.status(503).json({
      error: 'MongoDB is not connected. Configure MONGODB_URI in Settings -> Secrets.',
      code: 'MONGODB_NOT_CONNECTED',
    });
    return null;
  }
  return db;
}

function safeId(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function cleanDoc<T extends Record<string, unknown>>(doc: T | null): Record<string, unknown> | null {
  if (!doc) return null;
  const { _id, passwordHash, ...rest } = doc;
  void _id;
  void passwordHash;
  return rest;
}

function sanitizeImageList(raw: unknown, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((u): u is string => typeof u === 'string')
    .map((u) => u.trim())
    .filter(
      (u) =>
        u.startsWith('/src/assets/') ||
        u.startsWith('/assets/') ||
        u.startsWith('/api/uploads/') ||
        u.startsWith('/uploads/') ||
        /^https?:\/\//i.test(u)
    )
    .slice(0, max);
}

// ---------- Zod Validation Schemas ----------
const listingInputSchema = z.object({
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

const categoryInputSchema = z.object({
  id: z.string().max(64).optional(),
  name: z.string().trim().min(1).max(64),
  section: z.enum(['cars', 'bikes', 'properties', 'accessories']),
  description: z.string().max(200).optional(),
  image: z.string().max(500).optional(),
  active: z.boolean().default(true),
  sortOrder: z.number().min(0).max(9999).default(1),
});

const accessoryInputSchema = z.object({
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

const videoInputSchema = z.object({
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

const orderInputSchema = z.object({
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

// ---------- Health, DB Status & Payment Config ----------
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'carnhomes-marketplace' });
});

// ---------- Local MongoDB Email/Password Auth ----------
const loginInputSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

const registerInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128),
});

app.post('/api/auth/login', async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const parsed = loginInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const userDoc = await db.collection('users').findOne({ email });
  if (!userDoc || typeof userDoc.passwordHash !== 'string') {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (userDoc.status === 'suspended') {
    res.status(403).json({ error: 'Account is suspended.' });
    return;
  }
  if (!verifyPassword(parsed.data.password, userDoc.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const role =
    userDoc.role === 'admin' || userDoc.role === 'seller' ? userDoc.role : 'customer';
  const uid = String(userDoc.uid);
  const displayName = String(userDoc.displayName || email.split('@')[0]);
  const token = signSessionToken({ uid, email, name: displayName, role });
  res.json({
    token,
    user: {
      uid,
      email,
      displayName,
      emailVerified: true,
      photoURL: String(userDoc.photoURL || ''),
      role,
    },
  });
});

app.post('/api/auth/register', async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const parsed = registerInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const existing = await db.collection('users').findOne({ email });
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const now = new Date();
  const uid = genId('usr');
  const displayName = parsed.data.name;
  const userDoc = {
    uid,
    displayName,
    email,
    phone: '',
    address: '',
    city: 'Dhaka',
    businessName: '',
    photoURL: '',
    role: 'customer' as const,
    status: 'active' as const,
    passwordHash: hashPassword(parsed.data.password),
    createdAt: now,
    updatedAt: now,
  };
  await db.collection('users').insertOne(userDoc);
  await db.collection('publicProfiles').updateOne(
    { uid },
    {
      $setOnInsert: {
        uid,
        displayName,
        businessName: '',
        location: 'Dhaka',
        photoURL: '',
        verifiedSeller: false,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );
  const token = signSessionToken({ uid, email, name: displayName, role: 'customer' });
  res.status(201).json({
    token,
    user: {
      uid,
      email,
      displayName,
      emailVerified: true,
      photoURL: '',
      role: 'customer',
    },
  });
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const userDoc = await db.collection('users').findOne({ uid: req.authUser!.uid });
  const role =
    userDoc?.role === 'admin' || userDoc?.role === 'seller'
      ? userDoc.role
      : req.authUser!.isAdmin
        ? 'admin'
        : 'customer';
  res.json({
    user: {
      uid: req.authUser!.uid,
      email: req.authUser!.email,
      displayName: String(userDoc?.displayName || req.authUser!.name || req.authUser!.email.split('@')[0]),
      emailVerified: req.authUser!.emailVerified,
      photoURL: String(userDoc?.photoURL || req.authUser!.picture || ''),
      role,
    },
  });
});

app.get('/api/db/status', (_req, res) => {
  res.json(getMongoStatus());
});

app.post('/api/db/reconnect', requireAdmin, async (_req, res) => {
  await connectMongo();
  res.json(getMongoStatus());
});

app.get('/api/payments/config', (_req, res) => {
  const bkash = Boolean(
    process.env.BKASH_APP_KEY?.trim() &&
      process.env.BKASH_APP_SECRET?.trim() &&
      process.env.BKASH_USERNAME?.trim() &&
      process.env.BKASH_PASSWORD?.trim()
  );
  const nagad = Boolean(
    process.env.NAGAD_MERCHANT_ID?.trim() && process.env.NAGAD_PRIVATE_KEY?.trim()
  );
  const rocket = Boolean(
    process.env.ROCKET_MERCHANT_ID?.trim() && process.env.ROCKET_MERCHANT_SECRET?.trim()
  );
  const card = Boolean(
    process.env.CARD_STORE_ID?.trim() && process.env.CARD_STORE_PASSWORD?.trim()
  );

  res.json({
    cod: true,
    bkash,
    nagad,
    rocket,
    card,
    currency: 'BDT',
    deliveryFeeDhaka: 100,
    deliveryFeeOutside: 180,
    freeDeliveryThreshold: 5000,
  });
});

// ---------- Settings ----------
app.get('/api/settings', async (_req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const doc = await db.collection('settings').findOne({ id: 'marketplace' });
  res.json(
    cleanDoc(doc) || {
      id: 'marketplace',
      officeAddress: DEFAULT_OFFICE_ADDRESS,
      whatsappNumber: '',
      contactEmail: '',
      contactPhone: '',
      bkashNumber: '',
      nagadNumber: '',
      rocketNumber: '',
    }
  );
});

app.put('/api/settings', requireAdmin, async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const body = req.body as Record<string, unknown>;
  const payload = {
    id: 'marketplace',
    officeAddress: String(body.officeAddress || DEFAULT_OFFICE_ADDRESS).trim().slice(0, 240),
    whatsappNumber: String(body.whatsappNumber || '').trim().slice(0, 24),
    contactEmail: String(body.contactEmail || '').trim().slice(0, 160),
    contactPhone: String(body.contactPhone || '').trim().slice(0, 24),
    bkashNumber: String(body.bkashNumber || '').trim().slice(0, 24),
    nagadNumber: String(body.nagadNumber || '').trim().slice(0, 24),
    rocketNumber: String(body.rocketNumber || '').trim().slice(0, 24),
    facebookUrl: String(body.facebookUrl || '').trim().slice(0, 240),
    instagramUrl: String(body.instagramUrl || '').trim().slice(0, 240),
    youtubeUrl: String(body.youtubeUrl || '').trim().slice(0, 240),
    linkedinUrl: String(body.linkedinUrl || '').trim().slice(0, 240),
    tiktokUrl: String(body.tiktokUrl || '').trim().slice(0, 240),
    heroAnnouncement: String(body.heroAnnouncement || '').trim().slice(0, 160),
    updatedAt: new Date(),
  };
  await db.collection('settings').updateOne({ id: 'marketplace' }, { $set: payload }, { upsert: true });
  res.json(payload);
});

// ---------- Local Image Upload ----------
const ALLOWED_UPLOAD_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const uploadInputSchema = z.object({
  filename: z.string().max(160).optional(),
  dataUrl: z.string().min(20).max(8_000_000),
});

app.post('/api/upload', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const parsed = uploadInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid image payload.' });
    return;
  }
  const match = parsed.data.dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    res.status(400).json({ error: 'Unsupported image format.' });
    return;
  }
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_UPLOAD_TYPES[mime];
  if (!ext) {
    res.status(400).json({ error: 'Only JPG, PNG, WebP, or GIF images are allowed.' });
    return;
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: 'Image must be smaller than 5 MB.' });
    return;
  }
  const safeBase = (parsed.data.filename || 'image')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 40) || 'image';
  const id = `${safeBase}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  await db.collection('uploads').insertOne({
    id,
    filename: (parsed.data.filename || id).slice(0, 160),
    mimeType: mime,
    size: buffer.length,
    data: new Binary(buffer),
    uploadedBy: req.authUser?.uid || 'unknown',
    createdAt: new Date(),
  });
  res.status(201).json({ id, url: `/api/uploads/${id}`, storage: 'mongodb' });
});

app.get('/api/uploads/:id', async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = String(req.params.id || '').trim();
  if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) {
    res.status(400).json({ error: 'Invalid upload id.' });
    return;
  }
  const doc = await db.collection('uploads').findOne({ id });
  if (!doc || !doc.data) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }
  const mime = typeof doc.mimeType === 'string' ? doc.mimeType : 'application/octet-stream';
  const bytes = Buffer.isBuffer(doc.data)
    ? doc.data
    : doc.data.buffer
      ? Buffer.from(doc.data.buffer)
      : Buffer.from(doc.data as Uint8Array);
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(bytes);
});

// ---------- Categories ----------
app.get('/api/categories', optionalAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const includeInactive = req.query.all === 'true' && Boolean(req.authUser?.isAdmin);
  const filter: Record<string, unknown> = includeInactive ? {} : { active: true };
  if (typeof req.query.section === 'string' && ['cars', 'bikes', 'properties', 'accessories'].includes(req.query.section)) {
    filter.section = req.query.section;
  }
  const docs = await db.collection('categories').find(filter).sort({ sortOrder: 1 }).limit(100).toArray();
  res.json(docs.map(cleanDoc));
});

app.post('/api/categories', requireAdmin, async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const parsed = categoryInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data.' });
    return;
  }
  const slug = safeId(parsed.data.id || `${parsed.data.section}-${parsed.data.name}`).toLowerCase() || genId('cat');
  const safeImg = sanitizeImageList([parsed.data.image], 1)[0] || '';
  const now = new Date();
  await db.collection('categories').updateOne(
    { slug },
    {
      $set: {
        id: slug,
        slug,
        name: parsed.data.name,
        section: parsed.data.section,
        description: parsed.data.description || '',
        image: safeImg,
        active: parsed.data.active,
        sortOrder: parsed.data.sortOrder,
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );
  res.status(201).json({ id: slug, slug, image: safeImg });
});

app.delete('/api/categories/:id', requireAdmin, async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  await db.collection('categories').deleteOne({ $or: [{ id }, { slug: id }] });
  res.json({ deleted: true });
});

// ---------- Listings (Cars, Bikes, Properties) ----------
app.get('/api/listings', optionalAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const filter: Record<string, unknown> = {};

  if (req.query.all === 'true' && req.authUser?.isAdmin) {
    // admin sees all
  } else if (req.query.mine === 'true' && req.authUser) {
    filter.ownerId = req.authUser.uid;
  } else {
    filter.status = { $in: ['approved', 'sold'] };
  }

  if (typeof req.query.category === 'string' && ['cars', 'bikes', 'properties'].includes(req.query.category)) {
    filter.category = req.query.category;
  }

  const maxItems = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const docs = await db.collection('listings').find(filter).sort({ createdAt: -1 }).limit(maxItems).toArray();
  res.json(docs.map(cleanDoc));
});

app.get('/api/listings/:id', optionalAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const doc = await db.collection('listings').findOne({ id });
  if (!doc) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  const canView =
    doc.status === 'approved' ||
    doc.status === 'sold' ||
    req.authUser?.isAdmin ||
    (req.authUser && doc.ownerId === req.authUser.uid);
  if (!canView) {
    res.status(403).json({ error: 'Listing is pending approval.' });
    return;
  }
  res.json(cleanDoc(doc));
});

app.post('/api/listings', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const parsed = listingInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid listing payload.' });
    return;
  }
  const now = new Date();
  const id = genId('lst');
  const isAdmin = Boolean(req.authUser?.isAdmin);
  const autoApprove = isAdmin && req.body?.autoApprove === true;
  const doc = {
    id,
    ownerId: req.authUser!.uid,
    sellerName: (parsed.data.sellerName || req.authUser?.name || 'Seller').trim().slice(0, 80),
    sellerVerified: isAdmin,
    sellerWhatsapp: (parsed.data.sellerWhatsapp || '').trim().slice(0, 24),
    sellerPhone: (parsed.data.sellerPhone || '').trim().slice(0, 24),
    category: parsed.data.category,
    subCategory: (parsed.data.subCategory || '').trim().slice(0, 64),
    title: parsed.data.title,
    brand: (parsed.data.brand || '').trim().slice(0, 64),
    model: (parsed.data.model || '').trim().slice(0, 64),
    year: parsed.data.year,
    price: parsed.data.price,
    negotiable: parsed.data.negotiable,
    location: parsed.data.location,
    description: parsed.data.description,
    images: sanitizeImageList(parsed.data.images, 8),
    specs: parsed.data.specs || {},
    status: autoApprove ? 'approved' : 'pending',
    featured: false,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection('listings').insertOne(doc);
  res.status(201).json(cleanDoc(doc));
});

app.put('/api/listings/:id', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const existing = await db.collection('listings').findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  const isAdmin = Boolean(req.authUser?.isAdmin);
  const isOwner = existing.ownerId === req.authUser?.uid;
  if (!isAdmin && !isOwner) {
    res.status(403).json({ error: 'Not authorized to update this listing.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = { updatedAt: new Date() };

  if (isAdmin && body.status && ['pending', 'approved', 'rejected', 'sold'].includes(String(body.status))) {
    updates.status = body.status;
    if (typeof body.featured === 'boolean') updates.featured = body.featured;
    if (typeof body.sellerVerified === 'boolean') updates.sellerVerified = body.sellerVerified;
  } else if (
    isOwner &&
    Object.keys(body).length === 1 &&
    (body.status === 'sold' || body.status === 'approved') &&
    (existing.status === 'approved' || existing.status === 'sold')
  ) {
    updates.status = body.status;
  } else if (isOwner) {
    const parsed = listingInputSchema.partial().safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid listing update.' });
      return;
    }
    if (parsed.data.category) updates.category = parsed.data.category;
    if (parsed.data.subCategory !== undefined) updates.subCategory = parsed.data.subCategory;
    if (parsed.data.title) updates.title = parsed.data.title;
    if (parsed.data.brand !== undefined) updates.brand = parsed.data.brand;
    if (parsed.data.model !== undefined) updates.model = parsed.data.model;
    if (parsed.data.year !== undefined) updates.year = parsed.data.year;
    if (parsed.data.price !== undefined) updates.price = parsed.data.price;
    if (parsed.data.negotiable !== undefined) updates.negotiable = parsed.data.negotiable;
    if (parsed.data.location) updates.location = parsed.data.location;
    if (parsed.data.description) updates.description = parsed.data.description;
    if (parsed.data.sellerName) updates.sellerName = parsed.data.sellerName;
    if (parsed.data.sellerWhatsapp !== undefined) updates.sellerWhatsapp = parsed.data.sellerWhatsapp;
    if (parsed.data.sellerPhone !== undefined) updates.sellerPhone = parsed.data.sellerPhone;
    if (parsed.data.images) updates.images = sanitizeImageList(parsed.data.images, 8);
    if (parsed.data.specs) updates.specs = parsed.data.specs;
    updates.status = 'pending'; // Seller edits always require admin re-approval
  }

  await db.collection('listings').updateOne({ id }, { $set: updates });
  res.json({ updated: true, id });
});

app.delete('/api/listings/:id', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const existing = await db.collection('listings').findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && existing.ownerId !== req.authUser?.uid) {
    res.status(403).json({ error: 'Not authorized to delete this listing.' });
    return;
  }
  await db.collection('listings').deleteOne({ id });
  res.json({ deleted: true });
});

// ---------- Accessories ----------
app.get('/api/accessories', optionalAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  let filter: Record<string, unknown> = { active: true };
  if (req.query.all === 'true' && req.authUser?.isAdmin) {
    filter = {};
  } else if (req.query.mine === 'true' && req.authUser) {
    filter = { ownerId: req.authUser.uid };
  }
  const docs = await db.collection('accessories').find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  res.json(docs.map(cleanDoc));
});

app.get('/api/accessories/:id', async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const doc = await db.collection('accessories').findOne({ id });
  if (!doc) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  res.json(cleanDoc(doc));
});

app.post('/api/accessories', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const parsed = accessoryInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid accessory payload.' });
    return;
  }
  const now = new Date();
  const id = genId('acc');
  const isAdmin = Boolean(req.authUser?.isAdmin);
  const autoApprove = isAdmin && req.body?.autoApprove === true;
  const doc = {
    id,
    ownerId: req.authUser!.uid,
    sellerName: req.authUser?.name || 'Seller',
    ...parsed.data,
    active: autoApprove ? parsed.data.active : false,
    approvalStatus: autoApprove ? 'approved' : 'pending',
    images: sanitizeImageList(parsed.data.images, 6),
    rating: parsed.data.rating ?? 4.7,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection('accessories').insertOne(doc);
  res.status(201).json(cleanDoc(doc));
});

app.put('/api/accessories/:id', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const existing = await db.collection('accessories').findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const isAdmin = Boolean(req.authUser?.isAdmin);
  if (!isAdmin && existing.ownerId !== req.authUser?.uid) {
    res.status(403).json({ error: 'You can only edit your own accessories.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (typeof body.title === 'string' && body.title.trim().length >= 3) updates.title = body.title.trim().slice(0, 120);
  if (typeof body.category === 'string' && body.category.trim().length >= 2) updates.category = body.category.trim().slice(0, 64);
  if (typeof body.brand === 'string') updates.brand = body.brand.trim().slice(0, 64);
  if (typeof body.sku === 'string' && body.sku.trim().length >= 2) updates.sku = body.sku.trim().slice(0, 40);
  if (typeof body.description === 'string' && body.description.trim().length >= 5) updates.description = body.description.trim().slice(0, 1500);
  if (typeof body.price === 'number' && Number.isFinite(body.price) && body.price >= 0) updates.price = body.price;
  if (body.compareAtPrice === null || (typeof body.compareAtPrice === 'number' && Number.isFinite(body.compareAtPrice) && body.compareAtPrice >= 0)) {
    updates.compareAtPrice = body.compareAtPrice ?? undefined;
  }
  if (typeof body.stock === 'number' && Number.isFinite(body.stock) && body.stock >= 0) {
    updates.stock = Math.floor(body.stock);
  }
  if (Array.isArray(body.images)) updates.images = sanitizeImageList(body.images, 6);
  if (isAdmin) {
    if (typeof body.active === 'boolean') updates.active = body.active;
    if (typeof body.featured === 'boolean') updates.featured = body.featured;
    if (body.active === true) updates.approvalStatus = 'approved';
  }
  await db.collection('accessories').updateOne({ id }, { $set: updates });
  const updated = await db.collection('accessories').findOne({ id });
  res.json(cleanDoc(updated));
});

app.delete('/api/accessories/:id', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const existing = await db.collection('accessories').findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && existing.ownerId !== req.authUser?.uid) {
    res.status(403).json({ error: 'You can only delete your own accessories.' });
    return;
  }
  await db.collection('accessories').deleteOne({ id });
  res.json({ deleted: true });
});

// ---------- Orders ----------
app.get('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const filter = req.query.all === 'true' && req.authUser?.isAdmin ? {} : { userId: req.authUser!.uid };
  const docs = await db.collection('orders').find(filter).sort({ createdAt: -1 }).limit(150).toArray();
  res.json(docs.map(cleanDoc));
});

app.get('/api/orders/:id/items', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const order = await db.collection('orders').findOne({ id });
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && order.userId !== req.authUser?.uid) {
    res.status(403).json({ error: 'Not authorized to view this order.' });
    return;
  }
  res.json(Array.isArray(order.items) ? order.items : []);
});

app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const parsed = orderInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order details.' });
    return;
  }
  const isManualWallet = ['bkash', 'nagad', 'rocket'].includes(parsed.data.paymentMethod);
  if (parsed.data.paymentMethod === 'card') {
    res.status(400).json({ error: 'Card payment gateway is not yet configured. Please use Cash on Delivery, bKash, Nagad, or Rocket.' });
    return;
  }
  if (isManualWallet && (!parsed.data.transactionId || parsed.data.transactionId.trim().length < 4)) {
    res.status(400).json({ error: `Please provide a valid ${parsed.data.paymentMethod.toUpperCase()} Transaction ID (TrxID).` });
    return;
  }

  // Server-authoritative price calculation from MongoDB accessories
  const lineItems = [];
  let subtotal = 0;
  let itemCount = 0;
  for (const reqItem of parsed.data.items) {
    const product = await db.collection('accessories').findOne({ id: safeId(reqItem.productId), active: true });
    if (!product) {
      res.status(400).json({ error: `Product ${reqItem.productId} is no longer available.` });
      return;
    }
    const price = Number(product.price) || 0;
    subtotal += price * reqItem.quantity;
    itemCount += reqItem.quantity;
    lineItems.push({
      productId: product.id,
      title: product.title,
      price,
      quantity: reqItem.quantity,
      image: Array.isArray(product.images) ? product.images[0] || '' : '',
    });
  }

  const deliveryFee =
    subtotal >= 5000 ? 0 : parsed.data.city.toLowerCase().includes('dhaka') ? 100 : 180;
  const total = subtotal + deliveryFee;
  const now = new Date();
  const id = genId('ord');

  const safeScreenshot = parsed.data.paymentScreenshot
    ? sanitizeImageList([parsed.data.paymentScreenshot], 1)[0] || ''
    : '';

  const orderDoc = {
    id,
    userId: req.authUser!.uid,
    customerName: parsed.data.customerName,
    customerPhone: parsed.data.customerPhone,
    shippingAddress: parsed.data.shippingAddress,
    city: parsed.data.city,
    paymentMethod: parsed.data.paymentMethod,
    paymentStatus: isManualWallet ? 'pending_verification' : 'awaiting_cod',
    senderNumber: isManualWallet ? (parsed.data.senderNumber || '').trim().slice(0, 24) : '',
    transactionId: isManualWallet ? (parsed.data.transactionId || '').trim().slice(0, 80) : '',
    paymentScreenshot: isManualWallet ? safeScreenshot : '',
    orderStatus: 'pending',
    itemCount,
    subtotal,
    deliveryFee,
    total,
    notes: parsed.data.notes || '',
    items: lineItems,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection('orders').insertOne(orderDoc);
  res.status(201).json(cleanDoc(orderDoc));
});

app.put('/api/orders/:id', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const existing = await db.collection('orders').findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  const nextStatus = body.orderStatus !== undefined ? String(body.orderStatus) : '';
  const nextPaymentStatus = body.paymentStatus !== undefined ? String(body.paymentStatus) : '';
  const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
  const validPaymentStatuses = ['awaiting_cod', 'pending_gateway', 'pending_verification', 'paid', 'failed'];

  if (req.authUser?.isAdmin) {
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (nextStatus) {
      if (!validStatuses.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      updates.orderStatus = nextStatus;
    }
    if (nextPaymentStatus) {
      if (!validPaymentStatuses.includes(nextPaymentStatus)) {
        res.status(400).json({ error: 'Invalid payment status.' });
        return;
      }
      updates.paymentStatus = nextPaymentStatus;
    }
    await db.collection('orders').updateOne({ id }, { $set: updates });
    res.json({ updated: true });
    return;
  }
  if (!validStatuses.includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  if (existing.userId === req.authUser?.uid && existing.orderStatus === 'pending' && nextStatus === 'cancelled') {
    await db.collection('orders').updateOne({ id }, { $set: { orderStatus: 'cancelled', updatedAt: new Date() } });
    res.json({ updated: true });
    return;
  }
  res.status(403).json({ error: 'Not authorized to change this order status.' });
});

// ---------- Wishlists ----------
app.get('/api/wishlists', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const docs = await db.collection('wishlists').find({ userId: req.authUser!.uid }).limit(100).toArray();
  res.json(docs.map(cleanDoc));
});

app.post('/api/wishlists', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const body = req.body as Record<string, unknown>;
  const itemId = safeId(body.itemId);
  const itemType = body.itemType === 'accessory' ? 'accessory' : 'listing';
  const id = `${req.authUser!.uid}_${itemId}`.slice(0, 128);
  const doc = {
    id,
    userId: req.authUser!.uid,
    itemId,
    itemType,
    title: String(body.title || '').slice(0, 120),
    price: Number(body.price) || 0,
    image: String(body.image || '').slice(0, 500),
    location: String(body.location || '').slice(0, 100),
    createdAt: new Date(),
  };
  await db.collection('wishlists').updateOne({ id }, { $set: doc }, { upsert: true });
  res.status(201).json(doc);
});

app.delete('/api/wishlists/:id', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const existing = await db.collection('wishlists').findOne({ id });
  if (existing && (req.authUser?.isAdmin || existing.userId === req.authUser?.uid)) {
    await db.collection('wishlists').deleteOne({ id });
  }
  res.json({ deleted: true });
});

// ---------- Reviews ----------
app.get('/api/reviews', optionalAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const filter = req.query.all === 'true' && req.authUser?.isAdmin ? {} : { status: 'published' };
  const docs = await db.collection('reviews').find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  res.json(docs.map(cleanDoc));
});

app.post('/api/reviews', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const body = req.body as Record<string, unknown>;
  const id = genId('rev');
  const photoRaw = String(body.photoUrl || '').trim();
  const safePhoto = sanitizeImageList(photoRaw ? [photoRaw] : [], 1)[0] || '';
  const doc = {
    id,
    userId: req.authUser!.uid,
    authorName: String(body.authorName || req.authUser?.name || 'Member').trim().slice(0, 80),
    rating: Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5))),
    itemContext: String(body.itemContext || '').trim().slice(0, 100),
    location: String(body.location || '').trim().slice(0, 80),
    comment: String(body.comment || '').trim().slice(0, 600),
    photoUrl: safePhoto,
    authorPhoto: String(req.authUser?.picture || '').trim().slice(0, 500),
    verified: false,
    status: 'published',
    createdAt: new Date(),
  };
  if (doc.comment.length < 10) {
    res.status(400).json({ error: 'Comment must be at least 10 characters.' });
    return;
  }
  await db.collection('reviews').insertOne(doc);
  res.status(201).json(doc);
});

app.put('/api/reviews/:id', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const existing = await db.collection('reviews').findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  const isAdmin = Boolean(req.authUser?.isAdmin);
  const isOwner = existing.userId === req.authUser?.uid;
  if (!isAdmin && !isOwner) {
    res.status(403).json({ error: 'Not authorized to update this review.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = {};
  if (isAdmin) {
    if (body.status === 'published' || body.status === 'hidden') updates.status = body.status;
    if (typeof body.verified === 'boolean') updates.verified = body.verified;
  }
  if (body.authorName !== undefined) updates.authorName = String(body.authorName).trim().slice(0, 80);
  if (body.rating !== undefined) updates.rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)));
  if (body.itemContext !== undefined) updates.itemContext = String(body.itemContext).trim().slice(0, 100);
  if (body.location !== undefined) updates.location = String(body.location).trim().slice(0, 80);
  if (body.comment !== undefined) {
    const c = String(body.comment).trim().slice(0, 600);
    if (c.length < 10) {
      res.status(400).json({ error: 'Comment must be at least 10 characters.' });
      return;
    }
    updates.comment = c;
  }
  if (body.photoUrl !== undefined) {
    const photoRaw = String(body.photoUrl || '').trim();
    updates.photoUrl = sanitizeImageList(photoRaw ? [photoRaw] : [], 1)[0] || '';
  }
  await db.collection('reviews').updateOne({ id }, { $set: updates });
  res.json({ updated: true });
});

app.delete('/api/reviews/:id', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const existing = await db.collection('reviews').findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && existing.userId !== req.authUser?.uid) {
    res.status(403).json({ error: 'Not authorized to delete this review.' });
    return;
  }
  await db.collection('reviews').deleteOne({ id });
  res.json({ deleted: true });
});

// ---------- Inquiries ----------
app.get('/api/inquiries', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const filter = req.query.all === 'true' && req.authUser?.isAdmin ? {} : { recipientId: req.authUser!.uid };
  const docs = await db.collection('inquiries').find(filter).sort({ createdAt: -1 }).limit(150).toArray();
  res.json(docs.map(cleanDoc));
});

app.post('/api/inquiries', optionalAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const body = req.body as Record<string, unknown>;
  const name = String(body.name || '').trim().slice(0, 80);
  const message = String(body.message || '').trim().slice(0, 1000);
  if (name.length < 2 || message.length < 5) {
    res.status(400).json({ error: 'Name and message are required.' });
    return;
  }
  const id = genId('inq');
  const doc = {
    id,
    senderId: req.authUser?.uid,
    recipientId: safeId(body.recipientId || 'admin') || 'admin',
    listingId: body.listingId ? safeId(body.listingId) : undefined,
    listingTitle: body.listingTitle ? String(body.listingTitle).slice(0, 120) : undefined,
    name,
    phone: String(body.phone || '').trim().slice(0, 24),
    email: String(body.email || '').trim().slice(0, 160),
    message,
    status: 'new',
    createdAt: new Date(),
  };
  await db.collection('inquiries').insertOne(doc);
  res.status(201).json(doc);
});

app.put('/api/inquiries/:id', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const existing = await db.collection('inquiries').findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && existing.recipientId !== req.authUser?.uid) {
    res.status(403).json({ error: 'Not authorized.' });
    return;
  }
  const status = String((req.body as Record<string, unknown>).status || '');
  if (!['new', 'read', 'resolved'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  await db.collection('inquiries').updateOne({ id }, { $set: { status } });
  res.json({ updated: true });
});

// ---------- Users & Public Profiles ----------
app.get('/api/users/me', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const uid = req.authUser!.uid;
  const existing = await db.collection('users').findOne({ uid });
  if (existing) {
    res.json(cleanDoc(existing));
    return;
  }
  const now = new Date();
  const displayName = (req.authUser!.name || req.authUser!.email.split('@')[0] || 'Member').slice(0, 80);
  const doc = {
    uid,
    displayName,
    email: req.authUser!.email,
    photoURL: req.authUser!.picture || '',
    role: req.authUser!.isAdmin ? 'admin' : 'customer',
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
  await db.collection('users').insertOne(doc);
  await db.collection('publicProfiles').updateOne(
    { uid },
    {
      $setOnInsert: {
        uid,
        displayName,
        photoURL: req.authUser!.picture || '',
        verifiedSeller: req.authUser!.isAdmin,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );
  res.json(cleanDoc(doc));
});

app.put('/api/users/me', requireAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const uid = req.authUser!.uid;
  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = {
    displayName: String(body.displayName || 'Member').trim().slice(0, 80),
    phone: String(body.phone || '').trim().slice(0, 32),
    address: String(body.address || '').trim().slice(0, 240),
    city: String(body.city || '').trim().slice(0, 64),
    businessName: String(body.businessName || '').trim().slice(0, 100),
    updatedAt: new Date(),
  };
  if (!req.authUser!.isAdmin && (body.role === 'customer' || body.role === 'seller')) {
    updates.role = body.role;
  }
  await db.collection('users').updateOne({ uid }, { $set: updates });
  await db.collection('publicProfiles').updateOne(
    { uid },
    {
      $set: {
        displayName: updates.displayName,
        businessName: updates.businessName,
        location: updates.city,
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );
  res.json({ updated: true });
});

app.get('/api/users', requireAdmin, async (_req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const docs = await db.collection('users').find({}).limit(150).toArray();
  res.json(docs.map(cleanDoc));
});

app.put('/api/users/:uid', requireAdmin, async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const uid = safeId(req.params.uid);
  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (body.status === 'active' || body.status === 'suspended') updates.status = body.status;
  if (body.role === 'customer' || body.role === 'seller' || body.role === 'admin') updates.role = body.role;
  await db.collection('users').updateOne({ uid }, { $set: updates });
  if (typeof body.verifiedSeller === 'boolean') {
    await db.collection('publicProfiles').updateOne(
      { uid },
      { $set: { verifiedSeller: body.verifiedSeller, updatedAt: new Date() } }
    );
  }
  res.json({ updated: true });
});

app.get('/api/public-profiles', async (_req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const docs = await db.collection('publicProfiles').find({}).limit(150).toArray();
  const map: Record<string, unknown> = {};
  for (const d of docs) {
    map[String(d.uid)] = cleanDoc(d);
  }
  res.json(map);
});

// ---------- Dynamic Videos ----------
app.get('/api/videos', optionalAuth, async (req: AuthRequest, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const includeInactive = req.query.all === 'true' && Boolean(req.authUser?.isAdmin);
  const filter: Record<string, unknown> = includeInactive ? {} : { active: true };
  if (
    typeof req.query.category === 'string' &&
    ['cars', 'bikes', 'properties', 'accessories'].includes(req.query.category)
  ) {
    filter.category = req.query.category;
  }
  const docs = await db.collection('videos').find(filter).sort({ featured: -1, createdAt: -1 }).limit(100).toArray();
  res.json(docs.map(cleanDoc));
});

app.post('/api/videos', requireAdmin, async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const parsed = videoInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video data.' });
    return;
  }
  const id = parsed.data.id ? safeId(parsed.data.id) : genId('vid');
  const now = new Date();
  const safeThumb = sanitizeImageList([parsed.data.thumbnail], 1)[0] || '/src/assets/images/hero_carnhomes_banner_1797679998438.jpg';
  const safeVideoUrl =
    parsed.data.videoUrl && /^https?:\/\//i.test(parsed.data.videoUrl.trim())
      ? parsed.data.videoUrl.trim().slice(0, 500)
      : '';
  const payload = {
    id,
    category: parsed.data.category,
    title: parsed.data.title,
    summary: parsed.data.summary,
    videoUrl: safeVideoUrl,
    thumbnail: safeThumb,
    duration: (parsed.data.duration || '').trim().slice(0, 24),
    viewsLabel: (parsed.data.viewsLabel || '').trim().slice(0, 40),
    highlights: (parsed.data.highlights || []).map((h) => h.trim()).filter(Boolean).slice(0, 6),
    featured: parsed.data.featured,
    active: parsed.data.active,
    updatedAt: now,
  };
  await db.collection('videos').updateOne(
    { id },
    { $set: payload, $setOnInsert: { createdAt: now } },
    { upsert: true }
  );
  res.status(201).json(payload);
});

app.put('/api/videos/:id', requireAdmin, async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  const parsed = videoInputSchema.safeParse({ ...req.body, id });
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video data.' });
    return;
  }
  const safeThumb = sanitizeImageList([parsed.data.thumbnail], 1)[0] || '/src/assets/images/hero_carnhomes_banner_1797679998438.jpg';
  const safeVideoUrl =
    parsed.data.videoUrl && /^https?:\/\//i.test(parsed.data.videoUrl.trim())
      ? parsed.data.videoUrl.trim().slice(0, 500)
      : '';
  await db.collection('videos').updateOne(
    { id },
    {
      $set: {
        category: parsed.data.category,
        title: parsed.data.title,
        summary: parsed.data.summary,
        videoUrl: safeVideoUrl,
        thumbnail: safeThumb,
        duration: (parsed.data.duration || '').trim().slice(0, 24),
        viewsLabel: (parsed.data.viewsLabel || '').trim().slice(0, 40),
        highlights: (parsed.data.highlights || []).map((h) => h.trim()).filter(Boolean).slice(0, 6),
        featured: parsed.data.featured,
        active: parsed.data.active,
        updatedAt: new Date(),
      },
    }
  );
  res.json({ updated: true });
});

app.delete('/api/videos/:id', requireAdmin, async (req, res) => {
  const db = ensureMongo(res);
  if (!db) return;
  const id = safeId(req.params.id);
  await db.collection('videos').deleteOne({ id });
  res.json({ deleted: true });
});

// ---------- Admin Seed ----------
app.post('/api/admin/seed', requireAdmin, async (req: AuthRequest, res) => {
  try {
    if (!getDb()) {
      await connectMongo();
    }
    const count = await seedMongoCatalog(req.authUser!.uid, req.authUser!.name || 'CarNhomes Official');
    res.json({ seeded: count });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Seed failed.' });
  }
});

async function ensureAdminAccount() {
  const db = getDb();
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!db || !adminPassword) return;
  const adminEmail = getConfiguredAdminEmail();
  const now = new Date();
  const existing = await db.collection('users').findOne({ email: adminEmail });
  if (!existing) {
    const uid = 'local_admin_owner';
    await db.collection('users').insertOne({
      uid,
      displayName: 'CarNhomes Admin',
      email: adminEmail,
      phone: '',
      address: DEFAULT_OFFICE_ADDRESS,
      city: 'Dhaka',
      businessName: 'CarNhomes Official',
      photoURL: '',
      role: 'admin',
      status: 'active',
      passwordHash: hashPassword(adminPassword),
      createdAt: now,
      updatedAt: now,
    });
    await db.collection('publicProfiles').updateOne(
      { uid },
      {
        $setOnInsert: {
          uid,
          displayName: 'CarNhomes Admin',
          businessName: 'CarNhomes Official',
          location: 'Dhaka',
          photoURL: '',
          verifiedSeller: true,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    console.log(`Seeded local admin account for ${adminEmail}`);
  } else if (existing.role !== 'admin' || !existing.passwordHash) {
    await db.collection('users').updateOne(
      { _id: existing._id },
      {
        $set: {
          role: 'admin',
          status: 'active',
          passwordHash: hashPassword(adminPassword),
          updatedAt: now,
        },
      }
    );
    console.log(`Updated local admin credentials for ${adminEmail}`);
  }
}

async function startServer() {
  // Attempt MongoDB connection at startup (gracefully skips if MONGODB_URI isn't set yet)
  await connectMongo();
  await ensureAdminAccount();

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`CarNhomes server listening on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectFromMongoDB();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start CarNhomes server:', err);
    process.exit(1);
  });
}

export default app;
