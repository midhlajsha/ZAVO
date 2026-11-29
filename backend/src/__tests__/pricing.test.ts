import { describe, expect, it } from 'vitest';
import { calculateOrderPricing, validateCouponForSubtotal } from '../services/pricing.js';
import { Coupon, Product } from '../types/domain.js';

const sampleProduct: Product = {
  id: 'p1',
  name: 'Aurum Chronograph',
  sku: 'ZAVO-1',
  slug: 'aurum-chronograph',
  description: 'Luxury timepiece',
  categoryId: 'c1',
  images: ['https://example.com/1.jpg'],
  sellingPrice: 2000,
  currency: 'INR',
  availableStock: 5,
  variants: [
    { id: 'v1', sku: 'ZAVO-1-42', size: '42mm', priceOverride: 2500, stock: 3 },
  ],
  isActive: true,
  isFeatured: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const shippingConfig = {
  standardShippingFee: 199,
  freeShippingThreshold: 2999,
};

describe('Server-side Pricing & Coupon Engine', () => {
  it('calculates subtotal and applies shipping below threshold', () => {
    const products = new Map([[sampleProduct.id, sampleProduct]]);
    const inventory = new Map([[sampleProduct.id, 5]]);

    const res = calculateOrderPricing(
      [{ productId: 'p1', quantity: 1 }],
      products,
      inventory,
      shippingConfig
    );

    expect(res.subtotal).toBe(2000);
    expect(res.shippingFee).toBe(199);
    expect(res.finalTotal).toBe(2199);
  });

  it('applies variant price override and free shipping above threshold', () => {
    const products = new Map([[sampleProduct.id, sampleProduct]]);
    const inventory = new Map([[sampleProduct.id, 5]]);

    const res = calculateOrderPricing(
      [{ productId: 'p1', variantId: 'v1', quantity: 2 }],
      products,
      inventory,
      shippingConfig
    );

    expect(res.subtotal).toBe(5000);
    expect(res.shippingFee).toBe(0);
    expect(res.finalTotal).toBe(5000);
  });

  it('rejects insufficient stock', () => {
    const products = new Map([[sampleProduct.id, sampleProduct]]);
    const inventory = new Map([[sampleProduct.id, 2]]);

    expect(() =>
      calculateOrderPricing(
        [{ productId: 'p1', quantity: 3 }],
        products,
        inventory,
        shippingConfig
      )
    ).toThrow(/Insufficient stock/);
  });

  it('validates percentage coupon with max cap', () => {
    const coupon: Coupon = {
      id: 'c1',
      code: 'ZAVO10',
      type: 'percentage',
      value: 10,
      minOrderAmount: 1500,
      maxDiscountAmount: 300,
      usedCount: 0,
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const check = validateCouponForSubtotal(coupon, 4000);
    expect(check.valid).toBe(true);
    expect(check.discount).toBe(300);
  });

  it('rejects expired coupon', () => {
    const coupon: Coupon = {
      id: 'c2',
      code: 'OLD',
      type: 'fixed',
      value: 200,
      minOrderAmount: 500,
      usedCount: 0,
      isActive: true,
      expiresAt: '2020-01-01T00:00:00Z',
      createdAt: '2019-01-01T00:00:00Z',
      updatedAt: '2019-01-01T00:00:00Z',
    };

    const check = validateCouponForSubtotal(coupon, 2000, new Date('2026-01-01T00:00:00Z'));
    expect(check.valid).toBe(false);
    expect(check.reason).toMatch(/expired/i);
  });
});
