import crypto from 'crypto';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../config/env.js', () => ({
  env: {
    port: 8080,
    nodeEnv: 'test',
    frontendUrl: 'http://localhost:5173',
    firebaseProjectId: '',
    firebaseStorageBucket: '',
    firebaseServiceAccountJson: '',
    googleApplicationCredentials: '',
    adminSetupSecret: '',
    razorpayKeyId: 'rzp_test_dummy',
    razorpayKeySecret: 'test_secret_12345',
    razorpayWebhookSecret: 'webhook_secret_12345',
    defaultCurrency: 'INR',
    standardShippingFeeInr: 199,
    freeShippingThresholdInr: 2999,
    adminEmails: [],
  },
  isFirebaseConfigured: () => false,
  isMongoConfigured: () => false,
  isCloudinaryConfigured: () => false,
  isRazorpayConfigured: () => true,
}));

import { createApp } from '../app.js';
import { razorpayProvider } from '../services/payment/RazorpayProvider.js';
import { MARKETPLACE_ENABLED, splitOrderByVendor } from '../services/marketplace/MarketplaceStub.js';

describe('Security, Auth Protection & Razorpay Verification', () => {
  const app = createApp();

  it('returns health status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.brand).toBe('ZAVO');
  });

  it('blocks unauthenticated access to customer, checkout, and admin routes', async () => {
    const [custRes, chkRes, admRes] = await Promise.all([
      request(app).get('/api/customer/orders'),
      request(app).post('/api/checkout/orders').send({}),
      request(app).get('/api/admin/dashboard'),
    ]);

    expect(custRes.status).toBe(401);
    expect(chkRes.status).toBe(400);
    expect(admRes.status).toBe(401);
  });

  it('verifies valid Razorpay payment signature and rejects tampered signature', () => {
    const orderId = 'order_test_123';
    const paymentId = 'pay_test_456';
    const validSig = crypto
      .createHmac('sha256', 'test_secret_12345')
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    expect(
      razorpayProvider.verifySignature({
        providerOrderId: orderId,
        providerPaymentId: paymentId,
        signature: validSig,
      })
    ).toBe(true);

    expect(
      razorpayProvider.verifySignature({
        providerOrderId: orderId,
        providerPaymentId: paymentId,
        signature: '0'.repeat(validSig.length),
      })
    ).toBe(false);
  });

  it('verifies Razorpay webhook HMAC signature', () => {
    const payload = JSON.stringify({ event: 'payment.captured' });
    const sig = crypto
      .createHmac('sha256', 'webhook_secret_12345')
      .update(payload)
      .digest('hex');

    expect(razorpayProvider.verifyWebhookSignature(payload, sig)).toBe(true);
    expect(razorpayProvider.verifyWebhookSignature(payload, 'invalid')).toBe(false);
  });

  it('keeps multi-vendor marketplace features disabled in MVP', () => {
    expect(MARKETPLACE_ENABLED).toBe(false);
    expect(() => splitOrderByVendor([])).toThrow(/disabled/i);
  });
});
