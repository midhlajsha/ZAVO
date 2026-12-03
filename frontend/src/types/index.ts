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

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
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
  videoUrl?: string;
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
}

export interface CartItem {
  productId: string;
  variantId?: string;
  size?: string;
  color?: string;
  quantity: number;
  // Hydrated UI fields
  product?: Product;
}

export interface Address {
  id?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault?: boolean;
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
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  items: OrderItemSnapshot[];
  shippingAddress: Address;
  billingAddress: Address;
  currency: CurrencyCode;
  subtotal: number;
  discount: number;
  couponCode?: string | null;
  shippingFee: number;
  finalTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  razorpayOrderId?: string;
  trackingNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettings {
  announcementBarText: string;
  heroTitle: string;
  heroSubtitle: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber?: string;
}
