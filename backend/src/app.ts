import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {
  env,
  isCloudinaryConfigured,
  isFirebaseConfigured,
  isMongoConfigured,
  isRazorpayConfigured,
} from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import catalogRouter from './routes/catalog.js';
import customerRouter from './routes/customer.js';
import checkoutRouter, { razorpayWebhookHandler } from './routes/checkout.js';
import adminRouter from './routes/admin.js';

export function createApp() {
  const app = express();

  const helmetHandler =
    typeof helmet === 'function'
      ? helmet
      : (helmet as unknown as { default: () => express.RequestHandler }).default;
  app.use(helmetHandler());
  app.use(
    cors({
      origin: env.frontendUrl.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );

  // Capture rawBody for Razorpay webhook HMAC verification
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  app.use('/api', apiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      brand: 'ZAVO',
      firebaseConfigured: isFirebaseConfigured(),
      mongoConfigured: isMongoConfigured(),
      cloudinaryConfigured: isCloudinaryConfigured(),
      razorpayConfigured: isRazorpayConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/catalog', catalogRouter);
  app.use('/api/customer', customerRouter);
  app.use('/api/checkout', checkoutRouter);
  app.post('/api/payments/razorpay/webhook', razorpayWebhookHandler);
  app.use('/api/admin', adminRouter);

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[ZAVO API Error]', err.message);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}
