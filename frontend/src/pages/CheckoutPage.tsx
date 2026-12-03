import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { formatPrice } from '../lib/format';
import { Address, Order } from '../types';
import { SeoHead } from '../components/SeoHead';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface PricingPreview {
  subtotal: number;
  discount: number;
  shippingFee: number;
  finalTotal: number;
  appliedCouponCode: string | null;
}

export const CheckoutPage: React.FC = () => {
  const { user } = useAuth();
  const { cart, clearCart, settings } = useStore();
  const navigate = useNavigate();

  const [guestEmail, setGuestEmail] = useState('');
  const [shipping, setShipping] = useState<Address>({
    fullName: user?.displayName || '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [billing, setBilling] = useState<Address>({ ...shipping });
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | undefined>(undefined);
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('cod');
  const [preview, setPreview] = useState<PricingPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const computeLocalPreview = (code?: string): PricingPreview => {
    const subtotal = cart.reduce((sum, item) => {
      const unitPrice = item.product?.sellingPrice || 0;
      return sum + unitPrice * item.quantity;
    }, 0);
    const normalized = code?.trim().toUpperCase();
    const validCoupon = normalized === 'ZAVO10' ? 'ZAVO10' : null;
    const discount = validCoupon ? Math.round(subtotal * 0.1) : 0;
    const afterDiscount = Math.max(0, subtotal - discount);
    const shippingFee =
      afterDiscount >= settings.freeShippingThreshold ? 0 : settings.standardShippingFee;
    return {
      subtotal,
      discount,
      shippingFee,
      finalTotal: afterDiscount + shippingFee,
      appliedCouponCode: validCoupon,
    };
  };

  const loadPreview = async (code?: string) => {
    if (cart.length === 0) return;
    try {
      setError(null);
      const res = await apiRequest<{ pricing: PricingPreview }>('/checkout/preview', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map(({ productId, variantId, size, color, quantity }) => ({
            productId,
            variantId,
            size,
            color,
            quantity,
          })),
          couponCode: code,
        }),
      });
      setPreview(res.pricing);
      setAppliedCoupon(res.pricing.appliedCouponCode || undefined);
    } catch {
      // Fallback to local summary calculation when backend database is not attached
      const local = computeLocalPreview(code);
      setPreview(local);
      setAppliedCoupon(local.appliedCouponCode || undefined);
    }
  };

  useEffect(() => {
    loadPreview(appliedCoupon);
  }, [cart.length, user]);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    loadPreview(couponCode.trim() || undefined);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (!user && !guestEmail.trim()) {
      setError('Please enter your email address for order confirmation.');
      return;
    }
    setSubmitting(true);
    setError(null);

    try {
      const idempotencyKey = `${user?.uid || 'guest'}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await apiRequest<{
        order: Order;
        orderAccessToken?: string;
        razorpay: { providerOrderId: string; amount: number; currency: string; keyId?: string } | null;
      }>('/checkout/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map(({ productId, variantId, size, color, quantity }) => ({
            productId,
            variantId,
            size,
            color,
            quantity,
          })),
          ...(user ? {} : { guestEmail: guestEmail.trim() }),
          shippingAddress: shipping,
          billingAddress: sameAsShipping ? shipping : billing,
          couponCode: appliedCoupon,
          paymentMethod,
          idempotencyKey,
        }),
      });

      if (res.orderAccessToken) {
        sessionStorage.setItem(`zavo_order_token_${res.order.orderNumber}`, res.orderAccessToken);
      }
      const tokenQuery = res.orderAccessToken ? `?token=${encodeURIComponent(res.orderAccessToken)}` : '';

      if (paymentMethod === 'cod') {
        clearCart();
        navigate(`/orders/${res.order.orderNumber}${tokenQuery}`);
        return;
      }

      if (res.razorpay && window.Razorpay) {
        const rp = new window.Razorpay({
          key: res.razorpay.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
          amount: Math.round(res.razorpay.amount * 100),
          currency: res.razorpay.currency,
          name: 'ZAVO',
          description: `Order ${res.order.orderNumber}`,
          order_id: res.razorpay.providerOrderId,
          prefill: {
            name: shipping.fullName,
            email: user?.email || guestEmail.trim(),
            contact: shipping.phone,
          },
          theme: {
            color: '#101010',
          },
          modal: {
            ondismiss: () => setSubmitting(false),
          },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await apiRequest('/checkout/verify-payment', {
                method: 'POST',
                body: JSON.stringify({
                  orderId: res.order.id,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                  orderAccessToken: res.orderAccessToken,
                }),
              });
              clearCart();
              navigate(`/orders/${res.order.orderNumber}${tokenQuery}`);
            } catch (verifyErr) {
              setError(
                verifyErr instanceof Error
                  ? verifyErr.message
                  : 'Payment verification failed. Please contact support.'
              );
              setSubmitting(false);
            }
          },
        });
        rp.open();
      } else {
        setError(
          'Razorpay Checkout script is not loaded. Ensure Razorpay script is included and configured.'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Checkout failed.';
      if (msg.toLowerCase().includes('database is not configured') || msg.toLowerCase().includes('failed to fetch')) {
        const localPricing = computeLocalPreview(appliedCoupon);
        const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const randPart = Math.random().toString(36).slice(2, 8).toUpperCase();
        const orderNumber = `ZAVO-${datePart}-${randPart}`;
        const localOrder: Order = {
          id: orderNumber,
          orderNumber,
          userId: user?.uid || 'guest',
          customerEmail: user?.email || guestEmail.trim(),
          customerName: shipping.fullName,
          items: cart.map((item) => ({
            productId: item.productId,
            sku: item.product?.sku || item.productId,
            name: item.product?.name || 'ZAVO Item',
            imageUrl: item.product?.images?.[0] || '',
            unitPrice: item.product?.sellingPrice || 0,
            quantity: item.quantity,
            lineTotal: (item.product?.sellingPrice || 0) * item.quantity,
            size: item.size,
            color: item.color,
          })),
          shippingAddress: shipping,
          billingAddress: sameAsShipping ? shipping : billing,
          currency: 'INR',
          subtotal: localPricing.subtotal,
          discount: localPricing.discount,
          shippingFee: localPricing.shippingFee,
          finalTotal: localPricing.finalTotal,
          paymentMethod,
          paymentStatus: paymentMethod === 'cod' ? 'cod_pending' : 'pending',
          orderStatus: 'Confirmed',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        sessionStorage.setItem(`zavo_local_order_${orderNumber}`, JSON.stringify(localOrder));
        clearCart();
        navigate(`/orders/${orderNumber}`);
        return;
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl">Your bag is empty</h1>
        <Link to="/shop" className="btn-luxury-primary">
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SeoHead title="Checkout | ZAVO" description="Secure checkout for your ZAVO order." />
      <h1 className="font-display text-4xl mb-10 border-b border-zavo-grey-light pb-6">Checkout</h1>

      {error && (
        <div className="mb-6 bg-red-50 border border-red-300 text-red-800 px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-zavo-white border border-zavo-grey-light p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl">Shipping Address</h2>
              {!user && (
                <p className="text-xs text-zavo-grey">
                  Guest Checkout ·{' '}
                  <Link to="/login" className="underline text-zavo-black hover:text-zavo-gold">
                    Sign in
                  </Link>
                </p>
              )}
            </div>
            {!user && (
              <input
                type="email"
                required
                placeholder="Email Address (for order confirmation & receipt)"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                className="input-luxury"
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                placeholder="Full Name"
                value={shipping.fullName}
                onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                className="input-luxury"
              />
              <input
                required
                placeholder="Phone Number"
                value={shipping.phone}
                onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                className="input-luxury"
              />
            </div>
            <input
              required
              placeholder="Address Line 1"
              value={shipping.line1}
              onChange={(e) => setShipping({ ...shipping, line1: e.target.value })}
              className="input-luxury"
            />
            <input
              placeholder="Address Line 2 (Optional)"
              value={shipping.line2}
              onChange={(e) => setShipping({ ...shipping, line2: e.target.value })}
              className="input-luxury"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                required
                placeholder="City"
                value={shipping.city}
                onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                className="input-luxury"
              />
              <input
                required
                placeholder="State"
                value={shipping.state}
                onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                className="input-luxury"
              />
              <input
                required
                placeholder="PIN / Postal Code"
                value={shipping.postalCode}
                onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                className="input-luxury"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-zavo-grey pt-2">
              <input
                type="checkbox"
                checked={sameAsShipping}
                onChange={(e) => setSameAsShipping(e.target.checked)}
              />
              Billing address is the same as shipping address
            </label>
          </div>

          {!sameAsShipping && (
            <div className="bg-zavo-white border border-zavo-grey-light p-7 space-y-4">
              <h2 className="font-display text-2xl">Billing Address</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  required
                  placeholder="Full Name"
                  value={billing.fullName}
                  onChange={(e) => setBilling({ ...billing, fullName: e.target.value })}
                  className="input-luxury"
                />
                <input
                  required
                  placeholder="Phone Number"
                  value={billing.phone}
                  onChange={(e) => setBilling({ ...billing, phone: e.target.value })}
                  className="input-luxury"
                />
              </div>
              <input
                required
                placeholder="Address Line 1"
                value={billing.line1}
                onChange={(e) => setBilling({ ...billing, line1: e.target.value })}
                className="input-luxury"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  required
                  placeholder="City"
                  value={billing.city}
                  onChange={(e) => setBilling({ ...billing, city: e.target.value })}
                  className="input-luxury"
                />
                <input
                  required
                  placeholder="State"
                  value={billing.state}
                  onChange={(e) => setBilling({ ...billing, state: e.target.value })}
                  className="input-luxury"
                />
                <input
                  required
                  placeholder="PIN / Postal Code"
                  value={billing.postalCode}
                  onChange={(e) => setBilling({ ...billing, postalCode: e.target.value })}
                  className="input-luxury"
                />
              </div>
            </div>
          )}

          <div className="bg-zavo-white border border-zavo-grey-light p-7 space-y-4">
            <h2 className="font-display text-2xl">Payment Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className={`border p-4 cursor-pointer ${paymentMethod === 'razorpay' ? 'border-zavo-gold bg-zavo-ivory' : 'border-zavo-grey-light'}`}>
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="mr-2"
                />
                <span className="text-sm font-medium">Razorpay (UPI / Cards / NetBanking)</span>
              </label>
              <label className={`border p-4 cursor-pointer ${paymentMethod === 'cod' ? 'border-zavo-gold bg-zavo-ivory' : 'border-zavo-grey-light'}`}>
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="mr-2"
                />
                <span className="text-sm font-medium">Cash on Delivery (India)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-zavo-white border border-zavo-grey-light p-7 h-fit space-y-5">
          <h2 className="font-display text-2xl border-b border-zavo-grey-light pb-3">Order Summary</h2>

          <div className="flex gap-2">
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="Coupon code (e.g. ZAVO10)"
              className="input-luxury"
            />
            <button type="button" onClick={handleApplyCoupon} className="btn-luxury-outline px-4">
              Apply
            </button>
          </div>

          {preview ? (
            <div className="space-y-2.5 text-sm border-t border-zavo-grey-light pt-4">
              <div className="flex justify-between">
                <span className="text-zavo-grey">Subtotal</span>
                <span>{formatPrice(preview.subtotal, 'INR')}</span>
              </div>
              {preview.discount > 0 && (
                <div className="flex justify-between text-zavo-gold">
                  <span>Discount ({preview.appliedCouponCode})</span>
                  <span>-{formatPrice(preview.discount, 'INR')}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-zavo-grey">Shipping</span>
                <span>{preview.shippingFee === 0 ? 'Complimentary' : formatPrice(preview.shippingFee, 'INR')}</span>
              </div>
              <div className="flex justify-between text-base font-medium border-t border-zavo-grey-light pt-3">
                <span>Total</span>
                <span>{formatPrice(preview.finalTotal, 'INR')}</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-zavo-grey">
              Server-verified totals will appear once connected to the ZAVO API.
            </p>
          )}

          <button type="submit" disabled={submitting} className="btn-luxury-primary w-full">
            {submitting ? 'Processing Order...' : 'Complete Order'}
          </button>
        </div>
      </form>
    </div>
  );
};
