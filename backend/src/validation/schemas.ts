import { z } from 'zod';

export const addressSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(20),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().default(''),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(4).max(15),
  country: z.string().trim().min(2).max(80).default('India'),
  isDefault: z.boolean().optional().default(false),
});

export const cartItemSchema = z.object({
  productId: z.string().trim().min(1),
  variantId: z.string().trim().optional(),
  size: z.string().trim().optional(),
  color: z.string().trim().optional(),
  quantity: z.number().int().min(1).max(20),
});

export const checkoutCreateOrderSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(50),
  guestEmail: z.string().trim().email().max(150).optional(),
  shippingAddress: addressSchema.omit({ isDefault: true }),
  billingAddress: addressSchema.omit({ isDefault: true }).optional(),
  couponCode: z.string().trim().max(40).optional(),
  paymentMethod: z.enum(['razorpay', 'cod']),
  idempotencyKey: z.string().trim().min(8).max(100),
  notes: z.string().trim().max(500).optional(),
});

export const verifyPaymentSchema = z.object({
  orderId: z.string().trim().min(1),
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
  orderAccessToken: z.string().trim().optional(),
});

export const newsletterSchema = z.object({
  email: z.string().trim().email().max(150),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(2).max(150),
  sku: z.string().trim().min(2).max(60),
  slug: z.string().trim().min(2).max(160),
  description: z.string().trim().min(10).max(5000),
  categoryId: z.string().trim().min(1),
  images: z.array(z.string().url()).min(1).max(10),
  videoUrl: z.string().url().optional().or(z.literal('')),
  sellingPrice: z.number().positive(),
  originalPrice: z.number().positive().optional(),
  currency: z.enum(['INR', 'QAR', 'AED', 'SAR', 'USD']).default('INR'),
  availableStock: z.number().int().min(0),
  variants: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        sku: z.string().trim().min(1),
        size: z.string().trim().optional(),
        color: z.string().trim().optional(),
        colorHex: z.string().trim().optional(),
        priceOverride: z.number().positive().optional(),
        stock: z.number().int().min(0),
      })
    )
    .default([]),
  sizes: z.array(z.string().trim()).optional(),
  colors: z.array(z.string().trim()).optional(),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(''),
  imageUrl: z.string().url().or(z.literal('')).default(''),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export const couponInputSchema = z.object({
  code: z.string().trim().min(3).max(40).transform((s) => s.toUpperCase()),
  type: z.enum(['percentage', 'fixed']),
  value: z.number().positive(),
  minOrderAmount: z.number().min(0).default(0),
  maxDiscountAmount: z.number().positive().optional(),
  usageLimit: z.number().int().positive().optional(),
  isActive: z.boolean().default(true),
  expiresAt: z.string().optional(),
});

export const orderStatusUpdateSchema = z.object({
  orderStatus: z.enum([
    'Pending',
    'Confirmed',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled',
    'Refunded',
  ]),
  trackingNumber: z.string().trim().max(100).optional(),
});

export const siteSettingsSchema = z.object({
  announcementBarText: z.string().trim().min(1).max(200),
  heroTitle: z.string().trim().min(1).max(150),
  heroSubtitle: z.string().trim().min(1).max(300),
  freeShippingThreshold: z.number().min(0),
  standardShippingFee: z.number().min(0),
  supportEmail: z.string().trim().email(),
  supportPhone: z.string().trim().min(5).max(30),
  whatsappNumber: z.string().trim().max(30).optional().default(''),
});
