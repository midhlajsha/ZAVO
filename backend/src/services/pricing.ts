import { Coupon, OrderItemSnapshot, Product } from '../types/domain.js';

export interface CheckoutLineInput {
  productId: string;
  variantId?: string;
  size?: string;
  color?: string;
  quantity: number;
}

export interface CalculatedPricing {
  items: OrderItemSnapshot[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  finalTotal: number;
  appliedCouponCode: string | null;
}

export interface ShippingConfig {
  standardShippingFee: number;
  freeShippingThreshold: number;
}

export function validateCouponForSubtotal(
  coupon: Coupon | null | undefined,
  subtotal: number,
  now: Date = new Date()
): { valid: boolean; discount: number; reason?: string } {
  if (!coupon) {
    return { valid: false, discount: 0, reason: 'Coupon not found.' };
  }
  if (!coupon.isActive) {
    return { valid: false, discount: 0, reason: 'This coupon is inactive.' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now) {
    return { valid: false, discount: 0, reason: 'This coupon has expired.' };
  }
  if (typeof coupon.usageLimit === 'number' && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discount: 0, reason: 'This coupon has reached its usage limit.' };
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      discount: 0,
      reason: `Minimum order amount of ₹${coupon.minOrderAmount} is required for this coupon.`,
    };
  }

  let rawDiscount = 0;
  if (coupon.type === 'percentage') {
    rawDiscount = Math.round((subtotal * coupon.value) / 100);
    if (typeof coupon.maxDiscountAmount === 'number' && coupon.maxDiscountAmount > 0) {
      rawDiscount = Math.min(rawDiscount, coupon.maxDiscountAmount);
    }
  } else {
    rawDiscount = Math.round(coupon.value);
  }

  const discount = Math.max(0, Math.min(rawDiscount, subtotal));
  return { valid: true, discount };
}

export function calculateOrderPricing(
  lines: CheckoutLineInput[],
  productMap: Map<string, Product>,
  inventoryMap: Map<string, number>,
  shippingConfig: ShippingConfig,
  coupon?: Coupon | null
): CalculatedPricing {
  if (!lines.length) {
    throw new Error('Cart is empty.');
  }

  const items: OrderItemSnapshot[] = [];
  let subtotal = 0;

  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 20) {
      throw new Error(`Invalid quantity for product ${line.productId}.`);
    }

    const product = productMap.get(line.productId);
    if (!product || !product.isActive) {
      throw new Error(`Product ${line.productId} is unavailable.`);
    }

    let unitPrice = product.sellingPrice;
    let sku = product.sku;
    let availableStock = inventoryMap.get(product.id) ?? product.availableStock;

    if (line.variantId) {
      const variant = product.variants.find((v) => v.id === line.variantId);
      if (!variant) {
        throw new Error(`Selected variant for ${product.name} is unavailable.`);
      }
      if (typeof variant.priceOverride === 'number' && variant.priceOverride > 0) {
        unitPrice = variant.priceOverride;
      }
      sku = variant.sku || sku;
      availableStock = Math.min(availableStock, variant.stock);
    }

    if (availableStock < line.quantity) {
      throw new Error(`Insufficient stock for ${product.name}. Available: ${availableStock}.`);
    }

    const lineTotal = unitPrice * line.quantity;
    subtotal += lineTotal;

    items.push({
      productId: product.id,
      sku,
      name: product.name,
      imageUrl: product.images[0] || '',
      variantId: line.variantId,
      size: line.size,
      color: line.color,
      quantity: line.quantity,
      unitPrice,
      lineTotal,
      vendorId: product.vendorId ?? null,
    });
  }

  let discount = 0;
  let appliedCouponCode: string | null = null;

  if (coupon) {
    const check = validateCouponForSubtotal(coupon, subtotal);
    if (!check.valid) {
      throw new Error(check.reason || 'Coupon is invalid.');
    }
    discount = check.discount;
    appliedCouponCode = coupon.code;
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  const shippingFee =
    discountedSubtotal >= shippingConfig.freeShippingThreshold
      ? 0
      : shippingConfig.standardShippingFee;
  const finalTotal = discountedSubtotal + shippingFee;

  return {
    items,
    subtotal,
    discount,
    shippingFee,
    finalTotal,
    appliedCouponCode,
  };
}
