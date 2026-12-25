import { Router } from 'express';
import { requireAuth } from '../authMiddleware.ts';
import {
  forgotPassword,
  getCurrentSessionUser,
  login,
  register,
  resendOtp,
  resetPassword,
  sendSignupOtp,
  verifyOtp,
} from '../controllers/auth.controller.ts';
import {
  authRateLimiter,
  otpRequestRateLimiter,
  otpVerifyRateLimiter,
} from '../middleware/rateLimit.ts';
import { asyncHandler } from '../utils/http.ts';

const router = Router();
router.post('/login', authRateLimiter, asyncHandler(login));
router.post('/register', authRateLimiter, asyncHandler(register));
router.post('/send-signup-otp', otpRequestRateLimiter, asyncHandler(sendSignupOtp));
router.post('/forgot-password', otpRequestRateLimiter, asyncHandler(forgotPassword));
router.post('/resend-otp', otpRequestRateLimiter, asyncHandler(resendOtp));
router.post('/verify-otp', otpVerifyRateLimiter, asyncHandler(verifyOtp));
router.post('/reset-password', otpVerifyRateLimiter, asyncHandler(resetPassword));
router.get('/me', requireAuth, asyncHandler(getCurrentSessionUser));

export default router;
