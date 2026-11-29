import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env, isRazorpayConfigured } from '../../config/env.js';
import {
  CreatePaymentOrderInput,
  CreatePaymentOrderResult,
  PaymentProvider,
  VerifyPaymentInput,
} from './PaymentProvider.js';

export class RazorpayProvider implements PaymentProvider {
  readonly name = 'razorpay';
  private client: Razorpay | null = null;

  isConfigured(): boolean {
    return isRazorpayConfigured();
  }

  private getClient(): Razorpay {
    if (!this.isConfigured()) {
      throw new Error(
        'Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment variables.'
      );
    }
    if (!this.client) {
      this.client = new Razorpay({
        key_id: env.razorpayKeyId,
        key_secret: env.razorpayKeySecret,
      });
    }
    return this.client;
  }

  async createOrder(input: CreatePaymentOrderInput): Promise<CreatePaymentOrderResult> {
    const client = this.getClient();
    const amountInSmallestUnit = Math.round(input.amount * 100);

    const rpOrder = await client.orders.create({
      amount: amountInSmallestUnit,
      currency: input.currency,
      receipt: input.receiptId,
      notes: {
        orderNumber: input.orderNumber,
      },
    });

    return {
      provider: this.name,
      providerOrderId: rpOrder.id,
      amount: input.amount,
      currency: input.currency,
      keyId: env.razorpayKeyId,
    };
  }

  verifySignature(input: VerifyPaymentInput): boolean {
    if (!env.razorpayKeySecret) {
      throw new Error('RAZORPAY_KEY_SECRET is not configured.');
    }
    const payload = `${input.providerOrderId}|${input.providerPaymentId}`;
    const expectedSignature = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(payload)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const actualBuf = Buffer.from(input.signature, 'utf8');
    if (expectedBuf.length !== actualBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  }

  verifyWebhookSignature(rawBody: string | Buffer, signature: string): boolean {
    if (!env.razorpayWebhookSecret) {
      throw new Error('RAZORPAY_WEBHOOK_SECRET is not configured.');
    }
    const expectedSignature = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(rawBody)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const actualBuf = Buffer.from(signature, 'utf8');
    if (expectedBuf.length !== actualBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  }
}

export const razorpayProvider = new RazorpayProvider();
