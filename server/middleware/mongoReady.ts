import type { NextFunction, Request, Response } from 'express';
import { connectMongo, getDb } from '../mongo.ts';
import { ensureAdminAccount } from '../models/adminSeed.ts';

let mongoInitPromise: Promise<unknown> | null = null;

export async function mongoReadyMiddleware(_req: Request, _res: Response, next: NextFunction): Promise<void> {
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
}
