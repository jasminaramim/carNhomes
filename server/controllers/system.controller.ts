import type { Request, Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { connectMongo, getDb, getMongoStatus, seedMongoCatalog } from '../mongo.ts';

export function healthCheck(_req: Request, res: Response): void {
  res.json({ status: 'ok', service: 'carnhomes-marketplace' });
}

export function getDbStatus(_req: Request, res: Response): void {
  res.json(getMongoStatus());
}

export async function reconnectDb(_req: Request, res: Response): Promise<void> {
  await connectMongo();
  res.json(getMongoStatus());
}

export function getPaymentsConfig(_req: Request, res: Response): void {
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
}

export async function seedCatalog(req: AuthRequest, res: Response): Promise<void> {
  if (!getDb()) {
    await connectMongo();
  }
  const count = await seedMongoCatalog(req.authUser!.uid, req.authUser!.name || 'CarNhomes Official');
  res.json({ seeded: count });
}
