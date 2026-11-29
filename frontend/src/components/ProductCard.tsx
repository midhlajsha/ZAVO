import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag } from 'lucide-react';
import { Product } from '../types';
import { formatPrice } from '../lib/format';
import { useStore } from '../context/StoreContext';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { addToCart, toggleWishlist, isInWishlist } = useStore();
  const wishlisted = isInWishlist(product.id);
  const outOfStock = product.availableStock <= 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (outOfStock) return;
    const defaultVariant = product.variants[0];
    addToCart({
      productId: product.id,
      variantId: defaultVariant?.id,
      size: defaultVariant?.size || product.sizes?.[0],
      color: defaultVariant?.color || product.colors?.[0],
      quantity: 1,
      product,
    });
  };

  return (
    <div className="group bg-zavo-white border border-zavo-grey-light/70 transition-all duration-300 hover:border-zavo-gold/70 flex flex-col">
      <Link to={`/products/${product.slug}`} className="relative aspect-[4/5] overflow-hidden bg-zavo-ivory">
        <img
          src={product.images[0]}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        {outOfStock && (
          <span className="absolute top-3 left-3 bg-zavo-black text-zavo-white text-[10px] uppercase tracking-[0.2em] px-2.5 py-1">
            Sold Out
          </span>
        )}
        <button
          type="button"
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => {
            e.preventDefault();
            toggleWishlist(product.id);
          }}
          className="absolute top-3 right-3 w-9 h-9 bg-zavo-white/90 backdrop-blur-sm flex items-center justify-center text-zavo-black hover:text-zavo-gold transition-colors"
        >
          <Heart className="w-4 h-4" fill={wishlisted ? '#C9A45B' : 'none'} stroke={wishlisted ? '#C9A45B' : 'currentColor'} />
        </button>
      </Link>

      <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-zavo-grey mb-1">
            {product.categoryName || 'ZAVO Collection'}
          </p>
          <Link to={`/products/${product.slug}`}>
            <h3 className="font-display text-lg text-zavo-black group-hover:text-zavo-gold transition-colors line-clamp-1">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-zavo-grey-light/60">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-zavo-black">
              {formatPrice(product.sellingPrice, product.currency)}
            </span>
            {product.originalPrice && product.originalPrice > product.sellingPrice && (
              <span className="text-xs text-zavo-grey line-through">
                {formatPrice(product.originalPrice, product.currency)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={handleQuickAdd}
            className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.15em] text-zavo-black hover:text-zavo-gold disabled:opacity-40 transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'Unavailable' : 'Add'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
