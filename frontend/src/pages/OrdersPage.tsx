import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDate, formatPrice } from '../lib/format';
import { Order } from '../types';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { normalizeWhatsAppDigits } from '../components/WhatsAppButton';

export const OrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ items: Order[] }>('/customer/orders')
      .then((res) => setOrders(res.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SeoHead title="My Orders | ZAVO" description="View your ZAVO order history." />
      <h1 className="font-display text-4xl mb-10 border-b border-zavo-grey-light pb-6">My Orders</h1>

      {loading ? (
        <p className="text-sm text-zavo-grey">Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="bg-zavo-white border border-zavo-grey-light p-14 text-center space-y-4">
          <p className="font-display text-2xl">No orders placed yet</p>
          <Link to="/shop" className="btn-luxury-primary">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="bg-zavo-white border border-zavo-grey-light p-6 flex flex-wrap justify-between items-center gap-4">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-[0.2em] text-zavo-gold">{order.orderNumber}</p>
                <p className="text-sm text-zavo-grey">Placed on {formatDate(order.createdAt)}</p>
                <p className="text-sm font-medium">{formatPrice(order.finalTotal, order.currency)}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-xs uppercase tracking-[0.18em] px-3 py-1 bg-zavo-ivory border border-zavo-grey-light">
                  {order.orderStatus}
                </span>
                <Link to={`/orders/${order.orderNumber}`} className="btn-luxury-outline py-2 px-4">
                  Track
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const OrderTrackingPage: React.FC = () => {
  const { orderNumber: paramOrder } = useParams<{ orderNumber?: string }>();
  const [searchParams] = useSearchParams();
  const { settings } = useStore();
  const [orderNumber, setOrderNumber] = useState(paramOrder || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchOrder = async (num: string) => {
    const cleanNum = num.trim();
    if (!cleanNum) return;
    setLoading(true);
    setError(null);
    try {
      const localRaw = sessionStorage.getItem(`zavo_local_order_${cleanNum}`);
      if (localRaw) {
        setOrder(JSON.parse(localRaw) as Order);
        setLoading(false);
        return;
      }
      const token =
        searchParams.get('token') || sessionStorage.getItem(`zavo_order_token_${cleanNum}`) || '';
      const query = token ? `?token=${encodeURIComponent(token)}` : '';
      const res = await apiRequest<{ order: Order }>(`/checkout/orders/${cleanNum}${query}`);
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paramOrder) fetchOrder(paramOrder);
  }, [paramOrder]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <SeoHead title="Order Tracking | ZAVO" description="Track your ZAVO shipment." />
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">Logistics</p>
        <h1 className="font-display text-4xl">Order Tracking</h1>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchOrder(orderNumber);
        }}
        className="flex gap-3"
      >
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Enter Order Number (e.g. ZAVO-20261129-ABC123)"
          className="input-luxury"
        />
        <button type="submit" disabled={loading} className="btn-luxury-primary whitespace-nowrap">
          {loading ? 'Checking...' : 'Track Order'}
        </button>
      </form>

      {error && <div className="bg-red-50 border border-red-300 text-red-800 p-4 text-sm">{error}</div>}

      {order && (
        <div className="bg-zavo-white border border-zavo-grey-light p-7 space-y-6">
          <div className="flex flex-wrap justify-between gap-4 border-b border-zavo-grey-light pb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-zavo-gold">{order.orderNumber}</p>
              <p className="text-sm text-zavo-grey">Placed {formatDate(order.createdAt)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-[0.2em]">Status: {order.orderStatus}</p>
              <p className="text-xs text-zavo-grey">Payment: {order.paymentStatus}</p>
              {order.trackingNumber && (
                <p className="text-xs text-zavo-gold mt-1">AWB / Tracking: {order.trackingNumber}</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex justify-between text-sm">
                <span>
                  {item.name} × {item.quantity}
                </span>
                <span>{formatPrice(item.lineTotal, order.currency)}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-zavo-grey-light pt-4 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-zavo-grey">Subtotal</span>
              <span>{formatPrice(order.subtotal, order.currency)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-zavo-gold">
                <span>Discount</span>
                <span>-{formatPrice(order.discount, order.currency)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-zavo-grey">Shipping</span>
              <span>{order.shippingFee === 0 ? 'Complimentary' : formatPrice(order.shippingFee, order.currency)}</span>
            </div>
            <div className="flex justify-between font-medium text-base pt-2">
              <span>Total</span>
              <span>{formatPrice(order.finalTotal, order.currency)}</span>
            </div>
          </div>

          {(() => {
            const waDigits = normalizeWhatsAppDigits(
              import.meta.env.VITE_WHATSAPP_NUMBER || settings.whatsappNumber || settings.supportPhone
            );
            if (!waDigits) return null;
            const summaryLines = order.items
              .map(
                (i) =>
                  `• ${i.name} [${i.sku}]${i.size ? ` (${i.size})` : ''}${i.color ? ` (${i.color})` : ''} x${i.quantity} - ${formatPrice(i.lineTotal, order.currency)}`
              )
              .join('\n');
            const addr = order.shippingAddress;
            const addrText = addr
              ? `\nDelivery: ${addr.fullName}, ${addr.phone}\n${addr.line1}${addr.line2 ? `, ${addr.line2}` : ''}, ${addr.city}, ${addr.state} - ${addr.postalCode}`
              : '';
            const waText = encodeURIComponent(
              `Hello ZAVO, my order ${order.orderNumber} is placed!\n\n${summaryLines}\nTotal: ${formatPrice(order.finalTotal, order.currency)}\nPayment: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus})${addrText}`
            );
            return (
              <div className="pt-2">
                <a
                  href={`https://wa.me/${waDigits}?text=${waText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-luxury-primary inline-flex items-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send Order Details on WhatsApp
                </a>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
