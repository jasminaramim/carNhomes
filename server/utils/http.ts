import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Db } from 'mongodb';
import { getActiveDb } from '../models/collections.ts';

export function ensureMongo(res: Response): Db | null {
  const db = getActiveDb();
  if (!db) {
    res.status(503).json({
      error: 'MongoDB is not connected. Configure MONGODB_URI in Settings -> Secrets.',
      code: 'MONGODB_NOT_CONNECTED',
    });
    return null;
  }
  return db;
}

export function asyncHandler<T extends Request = Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    void fn(req as T, res, next).catch(next);
  };
}
