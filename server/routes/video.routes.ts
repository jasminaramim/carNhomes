import { Router } from 'express';
import { optionalAuth, requireAdmin } from '../authMiddleware.ts';
import { createVideo, deleteVideo, listVideos, updateVideo } from '../controllers/video.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listVideos));
router.post('/', requireAdmin, asyncHandler(createVideo));
router.put('/:id', requireAdmin, asyncHandler(updateVideo));
router.delete('/:id', requireAdmin, asyncHandler(deleteVideo));

export default router;
