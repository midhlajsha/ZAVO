import { CurrencyCode } from '../../types/domain.js';

export interface CreatePaymentOrderInput {
  orderNumber: string;
  amount: number;
  currency: CurrencyCode;
  receiptId: string;
}

export interface CreatePaymentOrderResult {
  provider: string;
  providerOrderId: string;
  amount: number;
  currency: CurrencyCode;
  keyId?: string;
}

export interface VerifyPaymentInput {
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}

export interface PaymentProvider {
  readonly name: string;
  isConfigured(): boolean;
  createOrder(input: CreatePaymentOrderInput): Promise<CreatePaymentOrderResult>;
  verifySignature(input: VerifyPaymentInput): boolean;
  verifyWebhookSignature(rawBody: string | Buffer, signature: string): boolean;
}
