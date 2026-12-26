import { Router } from 'express';
import { optionalAuth, requireAdmin } from '../authMiddleware.ts';
import { createFaq, deleteFaq, listFaqs, updateFaq } from '../controllers/faq.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listFaqs));
router.post('/', requireAdmin, asyncHandler(createFaq));
router.put('/:id', requireAdmin, asyncHandler(updateFaq));
router.delete('/:id', requireAdmin, asyncHandler(deleteFaq));

export default router;
