import { Router } from 'express';
import { requireAdmin, requireAuth } from '../authMiddleware.ts';
import {
  applyForSeller,
  getMe,
  listPublicProfiles,
  listUsers,
  sendSellerEmailOtp,
  sendSellerPhoneOtp,
  updateMe,
  updateUser,
  verifySellerEmailOtp,
  verifySellerPhoneOtp,
} from '../controllers/user.controller.ts';
import { otpRequestRateLimiter, otpVerifyRateLimiter } from '../middleware/rateLimit.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.get('/users/me', requireAuth, asyncHandler(getMe));
router.put('/users/me', requireAuth, asyncHandler(updateMe));
router.post('/users/apply-seller', requireAuth, asyncHandler(applyForSeller));
router.post('/users/seller-verify/send-email-otp', requireAuth, otpRequestRateLimiter, asyncHandler(sendSellerEmailOtp));
router.post('/users/seller-verify/verify-email-otp', requireAuth, otpVerifyRateLimiter, asyncHandler(verifySellerEmailOtp));
router.post('/users/seller-verify/send-phone-otp', requireAuth, otpRequestRateLimiter, asyncHandler(sendSellerPhoneOtp));
router.post('/users/seller-verify/verify-phone-otp', requireAuth, otpVerifyRateLimiter, asyncHandler(verifySellerPhoneOtp));
router.get('/users', requireAdmin, asyncHandler(listUsers));
router.put('/users/:uid', requireAdmin, asyncHandler(updateUser));
router.get('/public-profiles', asyncHandler(listPublicProfiles));

export default router;
