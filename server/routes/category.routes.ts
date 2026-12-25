import { Router } from 'express';
import { optionalAuth, requireAdmin } from '../authMiddleware.ts';
import { deleteCategory, listCategories, upsertCategory } from '../controllers/category.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listCategories));
router.post('/', requireAdmin, asyncHandler(upsertCategory));
router.delete('/:id', requireAdmin, asyncHandler(deleteCategory));

export default router;
