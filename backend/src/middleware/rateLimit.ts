import * as rateLimitModule from 'express-rate-limit';

const createRateLimit =
  typeof rateLimitModule.rateLimit === 'function'
    ? rateLimitModule.rateLimit
    : (rateLimitModule as unknown as { default: typeof rateLimitModule.rateLimit }).default;

export const apiLimiter = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});

export const strictLimiter = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sensitive requests. Please wait before retrying.' },
});

export const checkoutLimiter = createRateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many checkout attempts. Please wait a few minutes.' },
});
