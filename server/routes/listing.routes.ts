import { Router } from 'express';
import { optionalAuth, requireAuth } from '../authMiddleware.ts';
import {
  createListing,
  deleteListing,
  getListing,
  listListings,
  updateListing,
} from '../controllers/listing.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listListings));
router.get('/:id', optionalAuth, asyncHandler(getListing));
router.post('/', requireAuth, asyncHandler(createListing));
router.put('/:id', requireAuth, asyncHandler(updateListing));
router.delete('/:id', requireAuth, asyncHandler(deleteListing));

export default router;
