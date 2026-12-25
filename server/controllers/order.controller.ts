import type { Response } from 'express';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, genId, safeId, sanitizeImageList } from '../models/collections.ts';
import { orderInputSchema } from '../models/schemas.ts';
import { ensureMongo } from '../utils/http.ts';

export async function listOrders(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const filter = req.query.all === 'true' && req.authUser?.isAdmin ? {} : { userId: req.authUser!.uid };
  const docs = await Collections.orders(db).find(filter).sort({ createdAt: -1 }).limit(150).toArray();
  res.json(docs.map(cleanDoc));
}

export async function getOrderItems(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const order = await Collections.orders(db).findOne({ id });
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (!req.authUser?.isAdmin && order.userId !== req.authUser?.uid) {
    res.status(403).json({ error: 'Not authorized to view this order.' });
    return;
  }
  res.json(Array.isArray(order.items) ? order.items : []);
}

export async function createOrder(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = orderInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order details.' });
    return;
  }

  const isManualWallet = ['bkash', 'nagad', 'rocket'].includes(parsed.data.paymentMethod);
  if (parsed.data.paymentMethod === 'card') {
    res.status(400).json({
      error: 'Card payment gateway is not yet configured. Please use Cash on Delivery, bKash, Nagad, or Rocket.',
    });
    return;
  }
  if (isManualWallet && (!parsed.data.transactionId || parsed.data.transactionId.trim().length < 4)) {
    res.status(400).json({
      error: `Please provide a valid ${parsed.data.paymentMethod.toUpperCase()} Transaction ID (TrxID).`,
    });
    return;
  }

  // Server-authoritative price calculation from MongoDB accessories
  const lineItems = [];
  let subtotal = 0;
  let itemCount = 0;
  for (const reqItem of parsed.data.items) {
    const product = await Collections.accessories(db).findOne({ id: safeId(reqItem.productId), active: true });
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

  await Collections.orders(db).insertOne(orderDoc);
  res.status(201).json(cleanDoc(orderDoc));
}

export async function updateOrder(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const existing = await Collections.orders(db).findOne({ id });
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
    await Collections.orders(db).updateOne({ id }, { $set: updates });
    res.json({ updated: true });
    return;
  }

  if (!validStatuses.includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  if (existing.userId === req.authUser?.uid && existing.orderStatus === 'pending' && nextStatus === 'cancelled') {
    await Collections.orders(db).updateOne({ id }, { $set: { orderStatus: 'cancelled', updatedAt: new Date() } });
    res.json({ updated: true });
    return;
  }

  res.status(403).json({ error: 'Not authorized to change this order status.' });
}
