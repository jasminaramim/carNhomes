import { Router } from 'express';
import { requireAdmin } from '../authMiddleware.ts';
import {
  connectYouTube,
  createVideoUploadSession,
  disconnectYouTube,
  getMediaStatus,
  handleYouTubeCallback,
} from '../controllers/media.controller.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/status', requireAdmin, asyncHandler(getMediaStatus));
router.get('/youtube/connect', requireAdmin, asyncHandler(connectYouTube));
router.get('/youtube/callback', asyncHandler(handleYouTubeCallback));
router.post('/youtube/disconnect', requireAdmin, asyncHandler(disconnectYouTube));
router.post('/video/upload-session', requireAdmin, asyncHandler(createVideoUploadSession));

export default router;
