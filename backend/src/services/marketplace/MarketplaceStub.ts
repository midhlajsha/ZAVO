/**
 * FUTURE MARKETPLACE ARCHITECTURE (INACTIVE IN MVP)
 *
 * This module defines the data contracts and architectural extension points
 * for multi-vendor marketplace support (Phase 2+):
 * - Seller registration & verification
 * - Seller product ownership (`vendorId`)
 * - Commission calculation
 * - Multi-vendor order splitting
 * - Seller payouts
 *
 * Do NOT enable or expose these endpoints in the initial MVP.
 */

import { OrderItemSnapshot } from '../../types/domain.js';

export const MARKETPLACE_ENABLED = false;

export type SellerVerificationStatus = 'pending' | 'verified' | 'suspended';

export interface SellerProfile {
  id: string;
  businessName: string;
  email: string;
  verificationStatus: SellerVerificationStatus;
  commissionRatePercent: number;
  createdAt: string;
}

export interface VendorOrderSplit {
  vendorId: string;
  items: OrderItemSnapshot[];
  grossAmount: number;
  commissionAmount: number;
  netPayoutAmount: number;
}

export function splitOrderByVendor(_items: OrderItemSnapshot[]): VendorOrderSplit[] {
  if (!MARKETPLACE_ENABLED) {
    throw new Error('Multi-vendor marketplace features are disabled in the initial MVP.');
  }
  return [];
}
