import { Router } from 'express';
import { optionalAuth, requireAuth } from '../authMiddleware.ts';
import { createInquiry, listInquiries, updateInquiry } from '../controllers/inquiry.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', requireAuth, asyncHandler(listInquiries));
router.post('/', optionalAuth, asyncHandler(createInquiry));
router.put('/:id', requireAuth, asyncHandler(updateInquiry));

export default router;
