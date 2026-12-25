import { Router } from 'express';
import { requireAuth } from '../authMiddleware.ts';
import { addWishlist, listWishlists, removeWishlist } from '../controllers/wishlist.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', requireAuth, asyncHandler(listWishlists));
router.post('/', requireAuth, asyncHandler(addWishlist));
router.delete('/:id', requireAuth, asyncHandler(removeWishlist));

export default router;
