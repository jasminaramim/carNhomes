import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ADMIN_EMAIL } from './seedData.ts';
import { getDb } from './mongo.ts';
import { verifySessionToken } from './localAuth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadProjectId(): string | undefined {
  try {
    const configPath = path.resolve(__dirname, '../firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
      return cfg.projectId;
    }
  } catch {
    // ignore missing config
  }
  return undefined;
}

const projectId = loadProjectId();
let cachedAdminAuth: { verifyIdToken: (token: string) => Promise<{ uid: string; email?: string; email_verified?: boolean; name?: unknown; picture?: unknown }> } | null = null;
let adminAuthFailed = false;

async function getFirebaseAdminAuth() {
  if (cachedAdminAuth) return cachedAdminAuth;
  if (adminAuthFailed) return null;
  try {
    const { getApps, getApp, initializeApp } = await import('firebase-admin/app');
    const { getAuth } = await import('firebase-admin/auth');
    const adminApp = getApps().length
      ? getApp()
      : initializeApp(projectId ? { projectId } : {});
    cachedAdminAuth = getAuth(adminApp);
    return cachedAdminAuth;
  } catch (err) {
    adminAuthFailed = true;
    console.error('Firebase Admin unavailable in this runtime:', err instanceof Error ? err.message : err);
    return null;
  }
}

export interface AuthedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
  isAdmin: boolean;
}

export interface AuthRequest extends Request {
  authUser?: AuthedUser;
}

async function resolveAuthUser(req: Request): Promise<AuthedUser | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;

  // Support local MongoDB-backed email/password session tokens
  const localPayload = verifySessionToken(token);
  if (localPayload) {
    let role: string = localPayload.role;
    const db = getDb();
    if (db) {
      const userDoc = await db
        .collection('users')
        .findOne({ uid: localPayload.uid }, { projection: { role: 1, status: 1 } });
      if (userDoc?.status === 'suspended') return null;
      if (userDoc?.role) role = String(userDoc.role);
    }
    return {
      uid: localPayload.uid,
      email: localPayload.email,
      emailVerified: true,
      name: localPayload.name,
      isAdmin: role === 'admin',
    };
  }

  try {
    const adminAuth = await getFirebaseAdminAuth();
    if (!adminAuth) return null;
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    let isAdmin = emailVerified && email === ADMIN_EMAIL;

    if (!isAdmin && emailVerified) {
      const db = getDb();
      if (db) {
        const userDoc = await db.collection('users').findOne({ uid: decoded.uid }, { projection: { role: 1 } });
        if (userDoc?.role === 'admin') isAdmin = true;
      }
    }

    return {
      uid: decoded.uid,
      email,
      emailVerified,
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
      picture: typeof decoded.picture === 'string' ? decoded.picture : undefined,
      isAdmin,
    };
  } catch {
    return null;
  }
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  req.authUser = (await resolveAuthUser(req)) ?? undefined;
  next();
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const user = await resolveAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  req.authUser = user;
  next();
}

export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  const user = await resolveAuthUser(req);
  if (!user || !user.isAdmin) {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  req.authUser = user;
  next();
}
