import { Router } from 'express';
import { requireAuth } from '../authMiddleware.ts';
import { createOrder, getOrderItems, listOrders, updateOrder } from '../controllers/order.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', requireAuth, asyncHandler(listOrders));
router.get('/:id/items', requireAuth, asyncHandler(getOrderItems));
router.post('/', requireAuth, asyncHandler(createOrder));
router.put('/:id', requireAuth, asyncHandler(updateOrder));

export default router;
