import type { Request, Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, genId, safeId, sanitizeImageList } from '../models/collections.ts';
import { categoryInputSchema } from '../models/schemas.ts';
import { ensureMongo } from '../utils/http.ts';

export async function listCategories(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const includeInactive = req.query.all === 'true' && Boolean(req.authUser?.isAdmin);
  const filter: Record<string, unknown> = includeInactive ? {} : { active: true };
  if (
    typeof req.query.section === 'string' &&
    ['cars', 'bikes', 'properties', 'accessories'].includes(req.query.section)
  ) {
    filter.section = req.query.section;
  }

  const docs = await Collections.categories(db).find(filter).sort({ sortOrder: 1 }).limit(100).toArray();
  res.json(docs.map(cleanDoc));
}

export async function upsertCategory(req: Request, res: Response): Promise<void> {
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

  await Collections.categories(db).updateOne(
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
}

export async function deleteCategory(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  await Collections.categories(db).deleteOne({ $or: [{ id }, { slug: id }] });
  res.json({ deleted: true });
}
