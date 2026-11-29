import React from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../lib/format';
import { SeoHead } from '../components/SeoHead';

export const CartPage: React.FC = () => {
  const { cart, updateCartQuantity, removeFromCart, settings } = useStore();

  const estimatedSubtotal = cart.reduce((sum, item) => {
    const unit = item.product?.sellingPrice || 0;
    return sum + unit * item.quantity;
  }, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SeoHead title="Shopping Bag | ZAVO" description="Review your ZAVO shopping bag." />
      <h1 className="font-display text-4xl mb-10 border-b border-zavo-grey-light pb-6">Shopping Bag</h1>

      {cart.length === 0 ? (
        <div className="bg-zavo-white border border-zavo-grey-light p-16 text-center space-y-5">
          <p className="font-display text-2xl">Your bag is currently empty</p>
          <Link to="/shop" className="btn-luxury-primary">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-4">
            {cart.map((item) => {
              const p = item.product;
              if (!p) return null;
              return (
                <div
                  key={`${item.productId}-${item.variantId || 'base'}`}
                  className="bg-zavo-white border border-zavo-grey-light p-5 flex gap-5 items-center"
                >
                  <img
                    src={p.images[0]}
                    alt={p.name}
                    className="w-24 h-28 object-cover bg-zavo-ivory flex-shrink-0"
                  />
                  <div className="flex-1 space-y-1">
                    <Link to={`/products/${p.slug}`} className="font-display text-xl hover:text-zavo-gold">
                      {p.name}
                    </Link>
                    {(item.size || item.color) && (
                      <p className="text-xs text-zavo-grey">
                        {[item.size, item.color].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <p className="text-sm font-medium">{formatPrice(p.sellingPrice, p.currency)}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="inline-flex border border-zavo-grey-light">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity - 1)}
                        className="px-3 py-1.5 text-sm hover:bg-zavo-ivory"
                      >
                        -
                      </button>
                      <span className="px-3 py-1.5 text-sm">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity + 1)}
                        className="px-3 py-1.5 text-sm hover:bg-zavo-ivory"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => removeFromCart(item.productId, item.variantId)}
                      className="p-2 text-zavo-grey hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-zavo-white border border-zavo-grey-light p-7 h-fit space-y-5">
            <h2 className="font-display text-2xl border-b border-zavo-grey-light pb-3">Summary</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-zavo-grey">Estimated Subtotal</span>
                <span>{formatPrice(estimatedSubtotal, 'INR')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zavo-grey">Shipping</span>
                <span>
                  {estimatedSubtotal >= settings.freeShippingThreshold
                    ? 'Complimentary'
                    : formatPrice(settings.standardShippingFee, 'INR')}
                </span>
              </div>
            </div>
            <p className="text-xs text-zavo-grey">
              Final pricing, coupons, and stock are verified securely on the server at checkout.
            </p>
            <Link to="/checkout" className="btn-luxury-primary w-full">
              Proceed to Checkout
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
