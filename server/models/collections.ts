import type { Db } from 'mongodb';
import { getDb } from '../mongo.ts';

export const Collections = {
  users: (db: Db) => db.collection('users'),
  publicProfiles: (db: Db) => db.collection('publicProfiles'),
  settings: (db: Db) => db.collection('settings'),
  uploads: (db: Db) => db.collection('uploads'),
  categories: (db: Db) => db.collection('categories'),
  listings: (db: Db) => db.collection('listings'),
  accessories: (db: Db) => db.collection('accessories'),
  orders: (db: Db) => db.collection('orders'),
  wishlists: (db: Db) => db.collection('wishlists'),
  reviews: (db: Db) => db.collection('reviews'),
  inquiries: (db: Db) => db.collection('inquiries'),
  videos: (db: Db) => db.collection('videos'),
  faqs: (db: Db) => db.collection('faqs'),
};

export function getActiveDb(): Db | null {
  return getDb();
}

export function safeId(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
}

export function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function cleanDoc<T extends Record<string, unknown>>(doc: T | null): Record<string, unknown> | null {
  if (!doc) return null;
  const { _id, passwordHash, ...rest } = doc;
  void _id;
  void passwordHash;
  return rest;
}

export function sanitizeImageList(raw: unknown, max: number): string[] {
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
