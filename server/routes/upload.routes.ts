import { Router } from 'express';
import { requireAuth } from '../authMiddleware.ts';
import { getUploadById, uploadImage } from '../controllers/upload.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.post('/', requireAuth, asyncHandler(uploadImage));
router.get('/:id', asyncHandler(getUploadById));

export default router;
