import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Heart, Play, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../lib/format';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';

export const ProductDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { products, addToCart, toggleWishlist, isInWishlist } = useStore();

  const product = products.find((p) => p.slug === slug);
  const [selectedImage, setSelectedImage] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    product?.variants[0]?.id
  );
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl">Product Not Found</h1>
        <Link to="/shop" className="btn-luxury-primary">
          Return to Shop
        </Link>
      </div>
    );
  }

  const activeVariant = product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const displayPrice = activeVariant?.priceOverride || product.sellingPrice;
  const availableStock = activeVariant ? Math.min(product.availableStock, activeVariant.stock) : product.availableStock;
  const related = products.filter((p) => p.categoryId === product.categoryId && p.id !== product.id).slice(0, 4);

  const handleAdd = () => {
    if (availableStock <= 0) return;
    addToCart({
      productId: product.id,
      variantId: activeVariant?.id,
      size: activeVariant?.size || product.sizes?.[0],
      color: activeVariant?.color || product.colors?.[0],
      quantity,
      product,
    });
    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 2500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SeoHead
        title={product.seoTitle || `${product.name} | ZAVO`}
        description={product.seoDescription || product.description}
        ogImage={product.images[0]}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          image: product.images,
          description: product.description,
          sku: product.sku,
          offers: {
            '@type': 'Offer',
            priceCurrency: product.currency,
            price: displayPrice,
            availability: availableStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          },
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Gallery */}
        <div className="space-y-4">
          <div className="aspect-[4/5] bg-zavo-white border border-zavo-grey-light overflow-hidden">
            {showVideo && product.videoUrl ? (
              <video
                src={product.videoUrl}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-cover bg-black"
              />
            ) : (
              <img
                src={product.images[selectedImage] || product.images[0]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            )}
          </div>
          {(product.images.length > 1 || Boolean(product.videoUrl)) && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => {
                    setShowVideo(false);
                    setSelectedImage(idx);
                  }}
                  className={`aspect-square border overflow-hidden ${
                    !showVideo && idx === selectedImage ? 'border-zavo-gold' : 'border-zavo-grey-light'
                  }`}
                >
                  <img src={img} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
              {product.videoUrl && (
                <button
                  type="button"
                  onClick={() => setShowVideo(true)}
                  className={`aspect-square border flex flex-col items-center justify-center gap-1 bg-zavo-black text-zavo-ivory text-[10px] uppercase tracking-[0.15em] ${
                    showVideo ? 'border-zavo-gold' : 'border-zavo-grey-light'
                  }`}
                >
                  <Play className="w-5 h-5 text-zavo-gold" />
                  <span>Video</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">
              {product.categoryName || 'ZAVO Collection'} · SKU {activeVariant?.sku || product.sku}
            </p>
            <h1 className="font-display text-4xl text-zavo-black">{product.name}</h1>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-medium text-zavo-black">
              {formatPrice(displayPrice, product.currency)}
            </span>
            {product.originalPrice && product.originalPrice > displayPrice && (
              <span className="text-base text-zavo-grey line-through">
                {formatPrice(product.originalPrice, product.currency)}
              </span>
            )}
          </div>

          <p className="text-sm text-zavo-grey leading-relaxed whitespace-pre-line">{product.description}</p>

          {product.variants.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <p className="text-xs uppercase tracking-[0.2em]">Select Option</p>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`px-4 py-2 text-xs border transition-colors ${
                      (activeVariant?.id || '') === v.id
                        ? 'bg-zavo-black text-zavo-white border-zavo-black'
                        : 'bg-zavo-white text-zavo-black border-zavo-grey-light hover:border-zavo-gold'
                    }`}
                  >
                    {[v.size, v.color].filter(Boolean).join(' · ') || v.sku}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-4 pt-2">
            <label className="text-xs uppercase tracking-[0.2em]">Qty</label>
            <div className="inline-flex border border-zavo-grey-light bg-zavo-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2 text-sm hover:bg-zavo-ivory"
              >
                -
              </button>
              <span className="px-4 py-2 text-sm">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                className="px-3.5 py-2 text-sm hover:bg-zavo-ivory"
              >
                +
              </button>
            </div>
            <span className="text-xs text-zavo-grey">
              {availableStock > 0 ? `${availableStock} in stock` : 'Out of stock'}
            </span>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={availableStock <= 0}
              onClick={handleAdd}
              className="btn-luxury-primary flex-1 min-w-[200px]"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{availableStock > 0 ? 'Add to Bag' : 'Sold Out'}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              className="btn-luxury-outline px-5"
              aria-label="Toggle wishlist"
            >
              <Heart
                className="w-4 h-4"
                fill={isInWishlist(product.id) ? '#C9A45B' : 'none'}
                stroke={isInWishlist(product.id) ? '#C9A45B' : 'currentColor'}
              />
            </button>
          </div>

          {addedNotice && (
            <p className="text-xs text-zavo-gold uppercase tracking-[0.18em]">
              Added to your shopping bag. <Link to="/cart" className="underline text-zavo-black">View Bag</Link>
            </p>
          )}
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <div className="mt-24 pt-12 border-t border-zavo-grey-light">
          <h2 className="font-display text-3xl mb-8">Related Pieces</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
