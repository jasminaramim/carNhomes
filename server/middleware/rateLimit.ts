import type { NextFunction, Request, Response } from 'express';

interface RateBucket {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message?: string;
}

const stores = new Map<string, Map<string, RateBucket>>();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function createRateLimiter(options: RateLimiterOptions) {
  const store = new Map<string, RateBucket>();
  stores.set(options.keyPrefix, store);

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();

    // Opportunistic cleanup when store grows
    if (store.size > 500) {
      for (const [k, v] of store.entries()) {
        if (v.resetAt <= now) store.delete(k);
      }
    }

    const emailPart =
      typeof req.body?.email === 'string' && req.body.email.trim()
        ? `:${req.body.email.trim().toLowerCase().slice(0, 80)}`
        : '';
    const key = `${options.keyPrefix}:${getClientIp(req)}${emailPart}`;

    let bucket = store.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      store.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, options.max - bucket.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > options.max) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: options.message || `অনেক বেশি অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে ${retryAfterSeconds} সেকেন্ড পর আবার চেষ্টা করুন।`,
        retryAfterSeconds,
      });
      return;
    }

    next();
  };
}

export const apiRateLimiter = createRateLimiter({
  keyPrefix: 'api',
  windowMs: 60 * 1000, // 1 minute
  max: 180,
  message: 'Too many API requests. Please slow down and try again shortly.',
});

export const authRateLimiter = createRateLimiter({
  keyPrefix: 'auth',
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: 'Too many login or signup attempts. Please try again later.',
});

export const otpRequestRateLimiter = createRateLimiter({
  keyPrefix: 'otp_req',
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 6,
  message: 'Too many OTP requests. Please wait before requesting another code.',
});

export const otpVerifyRateLimiter = createRateLimiter({
  keyPrefix: 'otp_verify',
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 12,
  message: 'Too many OTP verification attempts. Please try again later.',
});
