import { Router } from 'express';
import { optionalAuth, requireAuth } from '../authMiddleware.ts';
import { createReview, deleteReview, listReviews, updateReview } from '../controllers/review.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listReviews));
router.post('/', requireAuth, asyncHandler(createReview));
router.put('/:id', requireAuth, asyncHandler(updateReview));
router.delete('/:id', requireAuth, asyncHandler(deleteReview));

export default router;
