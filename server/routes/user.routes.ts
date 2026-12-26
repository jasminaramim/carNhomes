import { Router } from 'express';
import { requireAdmin, requireAuth } from '../authMiddleware.ts';
import { applyForSeller, getMe, listPublicProfiles, listUsers, updateMe, updateUser } from '../controllers/user.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/users/me', requireAuth, asyncHandler(getMe));
router.put('/users/me', requireAuth, asyncHandler(updateMe));
router.post('/users/apply-seller', requireAuth, asyncHandler(applyForSeller));
router.get('/users', requireAdmin, asyncHandler(listUsers));
router.put('/users/:uid', requireAdmin, asyncHandler(updateUser));
router.get('/public-profiles', asyncHandler(listPublicProfiles));

export default router;
