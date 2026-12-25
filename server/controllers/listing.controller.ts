import type { Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, genId, safeId, sanitizeImageList } from '../models/collections.ts';
import { listingInputSchema } from '../models/schemas.ts';
import { ensureMongo } from '../utils/http.ts';

export async function listListings(req: AuthRequest, res: Response): Promise<void> {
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
  const docs = await Collections.listings(db).find(filter).sort({ createdAt: -1 }).limit(maxItems).toArray();
  res.json(docs.map(cleanDoc));
}

export async function getListing(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const doc = await Collections.listings(db).findOne({ id });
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
}

export async function createListing(req: AuthRequest, res: Response): Promise<void> {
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

  await Collections.listings(db).insertOne(doc);
  res.status(201).json(cleanDoc(doc));
}

export async function updateListing(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.listings(db).findOne({ id });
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

  await Collections.listings(db).updateOne({ id }, { $set: updates });
  res.json({ updated: true, id });
}

export async function deleteListing(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.listings(db).findOne({ id });
  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && existing.ownerId !== req.authUser?.uid) {
    res.status(403).json({ error: 'Not authorized to delete this listing.' });
    return;
  }

  await Collections.listings(db).deleteOne({ id });
  res.json({ deleted: true });
}
