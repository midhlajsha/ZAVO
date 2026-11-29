export type CurrencyCode = 'INR' | 'QAR' | 'AED' | 'SAR' | 'USD';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Refunded';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'cod_pending';

export type PaymentMethod = 'razorpay' | 'cod';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: 'customer' | 'admin';
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Address {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariant {
  id: string;
  sku: string;
  size?: string;
  color?: string;
  colorHex?: string;
  priceOverride?: number;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  slug: string;
  description: string;
  categoryId: string;
  categoryName?: string;
  images: string[];
  sellingPrice: number;
  originalPrice?: number;
  currency: CurrencyCode;
  availableStock: number;
  variants: ProductVariant[];
  sizes?: string[];
  colors?: string[];
  isActive: boolean;
  isFeatured: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  // Future marketplace readiness (null / 'zavo' in MVP)
  vendorId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryRecord {
  productId: string;
  sku: string;
  available: number;
  reserved: number;
  lowStockThreshold: number;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  sku: string;
  delta: number;
  reason: 'order_placed' | 'order_cancelled' | 'admin_adjustment' | 'restock';
  orderId?: string;
  actorId: string;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  variantId?: string;
  size?: string;
  color?: string;
  quantity: number;
}

export interface Cart {
  userId: string;
  items: CartItem[];
  updatedAt: string;
}

export interface Wishlist {
  userId: string;
  productIds: string[];
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
  usageLimit?: number;
  usedCount: number;
  isActive: boolean;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemSnapshot {
  productId: string;
  sku: string;
  name: string;
  imageUrl: string;
  variantId?: string;
  size?: string;
  color?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  vendorId?: string | null;
}

export interface AddressSnapshot {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  items: OrderItemSnapshot[];
  shippingAddress: AddressSnapshot;
  billingAddress: AddressSnapshot;
  currency: CurrencyCode;
  subtotal: number;
  discount: number;
  couponCode?: string | null;
  shippingFee: number;
  finalTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  idempotencyKey?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  trackingNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  provider: 'razorpay' | 'cod' | 'stripe' | 'paytabs';
  providerOrderId?: string;
  providerPaymentId?: string;
  amount: number;
  currency: CurrencyCode;
  status: PaymentStatus;
  verifiedServerSide: boolean;
  rawEventType?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettings {
  id: string;
  announcementBarText: string;
  heroTitle: string;
  heroSubtitle: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  supportEmail: string;
  supportPhone: string;
  updatedAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: string;
}
