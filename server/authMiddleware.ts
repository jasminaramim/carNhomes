import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ADMIN_EMAIL } from './seedData.ts';
import { getDb } from './mongo.ts';
import { verifySessionToken } from './localAuth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadProjectId(): string {
  try {
    const configPath = path.resolve(__dirname, '../firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
      if (cfg.projectId) return cfg.projectId;
    }
  } catch {
    // ignore missing config
  }
  return process.env.FIREBASE_PROJECT_ID?.trim() || 'carnhome-9f437';
}

const projectId = loadProjectId();
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> | null = null;
let certsExpireAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < certsExpireAt) return cachedCerts;
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) throw new Error(`Failed to fetch Google certs (${res.status})`);
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  cachedCerts = certs;
  certsExpireAt = Date.now() + Math.max(60_000, ttlMs);
  return certs;
}

function decodeBase64Url(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

/**
 * Dependency-free Firebase ID Token verifier using Google's official X.509 public certs
 * and Node's built-in crypto module (avoids firebase-admin ESM issues on Vercel).
 */
async function verifyFirebaseIdToken(token: string): Promise<{
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: unknown;
  picture?: unknown;
} | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) return null;

  const certs = await getGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = decodeBase64Url(sigB64);
  if (!verifier.verify(certPem, signature)) return null;

  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: unknown;
    picture?: unknown;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (!payload.sub || typeof payload.sub !== 'string') return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

  return {
    uid: payload.sub,
    email: payload.email,
    email_verified: payload.email_verified,
    name: payload.name,
    picture: payload.picture,
  };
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
    const decoded = await verifyFirebaseIdToken(token);
    if (!decoded) return null;
    const email = (decoded.email || '').toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    const activeAdminEmail = (process.env.ADMIN_EMAIL?.trim() || ADMIN_EMAIL).toLowerCase();
    let isAdmin = emailVerified && email === activeAdminEmail;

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
