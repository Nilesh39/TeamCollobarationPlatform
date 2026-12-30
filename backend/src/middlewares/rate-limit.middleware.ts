import { Request, Response, NextFunction } from 'express';
import { redis } from '../infrastructure/redis/redis.client';
import { TooManyRequestsError } from '../core/errors/AppError';
import { ErrorCode } from '../core/constants/error-codes';
import { env } from '../config/env.config';

export interface RateLimitOptions {
  windowSeconds: number;
  maxRequests: number;
  prefix?: string;
  message?: string;
  skip?: (req: Request) => boolean;
  keyGenerator?: (req: Request) => string;
}

export function rateLimiter(options: RateLimitOptions) {
  const {
    windowSeconds = 60,
    maxRequests = 10,
    prefix = 'rl',
    message = 'Too many requests. Please try again later.',
    skip,
    keyGenerator = (req: Request) => {
      const forwarded = req.headers['x-forwarded-for'];
      if (typeof forwarded === 'string') {
        return forwarded.split(',')[0].trim();
      }
      return req.ip || req.socket.remoteAddress || 'unknown';
    }
  } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (skip && skip(req)) {
        return next();
      }

      const clientKey = keyGenerator(req);
      const redisKey = `${prefix}:${clientKey}`;

      const count = await redis.incrWithExpiry(redisKey, windowSeconds);
      const remaining = Math.max(0, maxRequests - count);

      res.setHeader('X-RateLimit-Limit', maxRequests.toString());
      res.setHeader('X-RateLimit-Remaining', remaining.toString());
      res.setHeader('X-RateLimit-Window', windowSeconds.toString());

      if (count > maxRequests) {
        res.setHeader('Retry-After', windowSeconds.toString());
        return next(new TooManyRequestsError(message, ErrorCode.RATE_LIMIT_EXCEEDED));
      }

      next();
    } catch {
      // Fail open so transient cache issues never halt legitimate traffic
      next();
    }
  };
}

export const globalApiRateLimiter = rateLimiter({
  windowSeconds: 60,
  maxRequests: env.GLOBAL_RATE_LIMIT_MAX,
  prefix: 'rl:api',
  message: 'Global API rate limit exceeded. Please slow down and retry shortly.',
  skip: (req) => req.path.includes('/health') || req.path.includes('/realtime/stream')
});

export const authRateLimiter = rateLimiter({
  windowSeconds: 60,
  maxRequests: 30,
  prefix: 'rl:auth',
  message: 'Too many authentication attempts. Please try again in 1 minute.'
});

export const passwordResetRateLimiter = rateLimiter({
  windowSeconds: 300,
  maxRequests: 5,
  prefix: 'rl:pwd_reset',
  message: 'Too many password reset requests. Please wait 5 minutes before trying again.'
});

export const aiRateLimiter = rateLimiter({
  windowSeconds: 60,
  maxRequests: env.AI_RATE_LIMIT_MAX,
  prefix: 'rl:ai',
  message: 'AI rate limit reached. Please wait a minute before sending more AI requests.',
  keyGenerator: (req: Request) => {
    const userId = req.user?.userId;
    const tenantId = req.tenantContext?.tenantId;
    if (userId && tenantId) return `${tenantId}:${userId}`;
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') return forwarded.split(',')[0].trim();
    return req.ip || req.socket.remoteAddress || 'unknown';
  }
});
