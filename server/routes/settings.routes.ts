import { Router } from 'express';
import { requireAdmin } from '../authMiddleware.ts';
import { getSettings, updateSettings } from '../controllers/settings.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', asyncHandler(getSettings));
router.put('/', requireAdmin, asyncHandler(updateSettings));

export default router;
