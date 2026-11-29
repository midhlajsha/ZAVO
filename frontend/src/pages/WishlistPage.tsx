import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';

export const WishlistPage: React.FC = () => {
  const { products, wishlist } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SeoHead title="Wishlist | ZAVO" description="Your saved ZAVO luxury pieces." />
      <h1 className="font-display text-4xl mb-10 border-b border-zavo-grey-light pb-6">Wishlist</h1>

      {savedProducts.length === 0 ? (
        <div className="bg-zavo-white border border-zavo-grey-light p-16 text-center space-y-5">
          <p className="font-display text-2xl">Your wishlist is empty</p>
          <Link to="/shop" className="btn-luxury-primary">
            Discover Pieces
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {savedProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
};
