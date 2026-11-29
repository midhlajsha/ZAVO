import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gem, Globe, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';

export const HomePage: React.FC = () => {
  const { products, categories, settings } = useStore();

  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4);
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);
  const featured = products.filter((p) => p.isFeatured).slice(0, 3);

  return (
    <div>
      <SeoHead
        title="ZAVO — SHOP BEYOND ORDINARY."
        description={settings.heroSubtitle}
      />

      {/* Hero Banner */}
      <section className="relative bg-zavo-black text-zavo-white overflow-hidden">
        <div className="absolute inset-0 opacity-40">
          <img
            src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1800&q=80"
            alt="ZAVO Luxury Editorial"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-28 sm:py-36 lg:py-44">
          <div className="max-w-2xl space-y-6">
            <p className="text-xs uppercase tracking-[0.3em] text-zavo-gold">
              ZAVO House of Curated Luxury
            </p>
            <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-normal tracking-wide leading-[1.08]">
              {settings.heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-zavo-ivory/85 font-light max-w-xl leading-relaxed">
              {settings.heroSubtitle}
            </p>
            <div className="pt-4 flex flex-wrap gap-4">
              <Link to="/shop" className="btn-luxury-gold">
                <span>Shop Now</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/categories"
                className="inline-flex items-center justify-center border border-zavo-ivory/40 text-zavo-white px-7 py-3.5 text-xs uppercase tracking-[0.2em] hover:border-zavo-gold hover:text-zavo-gold transition-colors"
              >
                Explore Categories
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">Curated Worlds</p>
            <h2 className="font-display text-3xl sm:text-4xl">Featured Categories</h2>
          </div>
          <Link to="/categories" className="text-xs uppercase tracking-[0.2em] hover:text-zavo-gold transition-colors">
            View All
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {categories.slice(0, 4).map((cat) => (
            <Link
              key={cat.id}
              to={`/categories/${cat.slug}`}
              className="group relative aspect-[3/4] overflow-hidden bg-zavo-black"
            >
              <img
                src={cat.imageUrl}
                alt={cat.name}
                loading="lazy"
                className="w-full h-full object-cover opacity-80 transition-transform duration-700 group-hover:scale-105 group-hover:opacity-65"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-zavo-black/85 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 text-zavo-white">
                <h3 className="font-display text-2xl mb-1">{cat.name}</h3>
                <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-zavo-gold">
                  Discover <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Best Sellers */}
      <section className="bg-zavo-white py-20 border-y border-zavo-grey-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">Signature Pieces</p>
              <h2 className="font-display text-3xl sm:text-4xl">Best Sellers</h2>
            </div>
            <Link to="/shop" className="text-xs uppercase tracking-[0.2em] hover:text-zavo-gold transition-colors">
              Shop All
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {(bestSellers.length ? bestSellers : products.slice(0, 4)).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* Featured Collections */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-xl mx-auto mb-12">
          <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">Editorial Selection</p>
          <h2 className="font-display text-3xl sm:text-4xl">Featured Collections</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featured.map((item) => (
            <Link
              key={item.id}
              to={`/products/${item.slug}`}
              className="group bg-zavo-white border border-zavo-grey-light p-5 hover:border-zavo-gold transition-colors"
            >
              <div className="aspect-square overflow-hidden bg-zavo-ivory mb-4">
                <img
                  src={item.images[0]}
                  alt={item.name}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-zavo-gold mb-1">
                {item.categoryName}
              </p>
              <h3 className="font-display text-xl text-zavo-black">{item.name}</h3>
            </Link>
          ))}
        </div>
      </section>

      {/* New Arrivals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">Latest Atelier Releases</p>
            <h2 className="font-display text-3xl sm:text-4xl">New Arrivals</h2>
          </div>
          <Link to="/shop?sort=newest" className="text-xs uppercase tracking-[0.2em] hover:text-zavo-gold transition-colors">
            Explore New
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {(newArrivals.length ? newArrivals : products.slice(0, 4)).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Special Offers Banner */}
      <section className="bg-zavo-black text-zavo-ivory py-16 border-y border-zavo-gold/30">
        <div className="max-w-5xl mx-auto px-4 text-center space-y-4">
          <p className="text-xs uppercase tracking-[0.3em] text-zavo-gold">Privilege Invitation</p>
          <h2 className="font-display text-3xl sm:text-4xl">
            Complimentary Express Shipping Above ₹{settings.freeShippingThreshold.toLocaleString('en-IN')}
          </h2>
          <p className="text-sm text-zavo-grey max-w-xl mx-auto">
            Enjoy insured doorstep delivery across India. Apply code <span className="text-zavo-gold font-medium">ZAVO10</span> at checkout on eligible orders.
          </p>
          <div className="pt-2">
            <Link to="/shop" className="btn-luxury-gold">
              Shop The Collection
            </Link>
          </div>
        </div>
      </section>

      {/* Why Shop With ZAVO */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
        <div className="text-center mb-12">
          <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">The ZAVO Standard</p>
          <h2 className="font-display text-3xl sm:text-4xl">Why Shop With ZAVO</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            {
              icon: Gem,
              title: 'Curated Craftsmanship',
              desc: 'Every silhouette is inspected for material integrity, balance, and enduring finish.',
            },
            {
              icon: Truck,
              title: 'Insured Dispatch',
              desc: 'Tracked express courier delivery across major Indian cities in signature packaging.',
            },
            {
              icon: ShieldCheck,
              title: 'Verified Checkout',
              desc: 'Server-verified pricing and encrypted Razorpay & Cash on Delivery checkout.',
            },
            {
              icon: Globe,
              title: 'Built For Tomorrow',
              desc: 'Headquartered for India with international expansion to the GCC underway.',
            },
          ].map((item) => (
            <div key={item.title} className="bg-zavo-white border border-zavo-grey-light p-7 space-y-3">
              <item.icon className="w-6 h-6 text-zavo-gold" strokeWidth={1.5} />
              <h3 className="font-display text-xl">{item.title}</h3>
              <p className="text-sm text-zavo-grey leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
