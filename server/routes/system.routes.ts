import { Router } from 'express';
import { requireAdmin } from '../authMiddleware.ts';
import { getDbStatus, getPaymentsConfig, healthCheck, reconnectDb, seedCatalog } from '../controllers/system.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/health', healthCheck);
router.get('/db/status', getDbStatus);
router.post('/db/reconnect', requireAdmin, asyncHandler(reconnectDb));
router.get('/payments/config', getPaymentsConfig);
router.post('/admin/seed', requireAdmin, asyncHandler(seedCatalog));

export default router;
