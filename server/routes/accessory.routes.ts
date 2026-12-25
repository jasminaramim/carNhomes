import { Router } from 'express';
import { optionalAuth, requireAuth } from '../authMiddleware.ts';
import {
  createAccessory,
  deleteAccessory,
  getAccessory,
  listAccessories,
  updateAccessory,
} from '../controllers/accessory.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listAccessories));
router.get('/:id', asyncHandler(getAccessory));
router.post('/', requireAuth, asyncHandler(createAccessory));
router.put('/:id', requireAuth, asyncHandler(updateAccessory));
router.delete('/:id', requireAuth, asyncHandler(deleteAccessory));

export default router;
