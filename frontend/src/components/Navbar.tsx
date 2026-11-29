import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, Shield, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { ZavoLogo } from './ZavoLogo';

export const Navbar: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { cartCount, wishlist, settings, usingSampleData } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`);
      setSearchOpen(false);
      setMobileMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-zavo-ivory/95 backdrop-blur-md border-b border-zavo-grey-light">
      {/* Announcement Bar */}
      <div className="bg-zavo-black text-zavo-ivory text-[11px] tracking-[0.2em] uppercase py-2 px-4 text-center">
        <span>{settings.announcementBarText}</span>
        {usingSampleData && (
          <span className="ml-3 inline-block border border-zavo-gold/60 text-zavo-gold px-2 py-0.5 text-[10px]">
            Sample Catalog Preview
          </span>
        )}
      </div>

      {/* Main Nav */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-20 flex items-center justify-between gap-4">
          {/* Mobile menu button */}
          <button
            type="button"
            aria-label="Toggle menu"
            className="lg:hidden p-2 text-zavo-black hover:text-zavo-gold transition-colors"
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Left nav links */}
          <nav className="hidden lg:flex items-center gap-8 text-xs uppercase tracking-[0.18em]">
            <Link to="/shop" className="hover:text-zavo-gold transition-colors">
              Shop
            </Link>
            <Link to="/categories" className="hover:text-zavo-gold transition-colors">
              Categories
            </Link>
            <Link to="/about" className="hover:text-zavo-gold transition-colors">
              About
            </Link>
            <Link to="/contact" className="hover:text-zavo-gold transition-colors">
              Concierge
            </Link>
          </nav>

          {/* Center Logo */}
          <div className="flex-shrink-0">
            <ZavoLogo showTagline={false} />
          </div>

          {/* Right icons */}
          <div className="flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              aria-label="Search"
              onClick={() => setSearchOpen((v) => !v)}
              className="p-1.5 text-zavo-black hover:text-zavo-gold transition-colors"
            >
              <Search className="w-5 h-5" strokeWidth={1.5} />
            </button>

            {isAdmin && (
              <Link
                to="/admin"
                aria-label="Admin Dashboard"
                title="Admin Dashboard"
                className="p-1.5 text-zavo-gold hover:text-zavo-black transition-colors"
              >
                <Shield className="w-5 h-5" strokeWidth={1.5} />
              </Link>
            )}

            <Link
              to={user ? '/account' : '/login'}
              aria-label="Account"
              className="p-1.5 text-zavo-black hover:text-zavo-gold transition-colors"
            >
              <User className="w-5 h-5" strokeWidth={1.5} />
            </Link>

            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative p-1.5 text-zavo-black hover:text-zavo-gold transition-colors"
            >
              <Heart className="w-5 h-5" strokeWidth={1.5} />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-zavo-gold text-zavo-black text-[10px] font-semibold w-4 h-4 rounded-full flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              aria-label="Shopping Cart"
              className="relative p-1.5 text-zavo-black hover:text-zavo-gold transition-colors"
            >
              <ShoppingBag className="w-5 h-5" strokeWidth={1.5} />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-zavo-black text-zavo-white text-[10px] font-semibold w-4 h-4 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <form onSubmit={handleSearch} className="pb-4 pt-1 border-t border-zavo-grey-light">
            <div className="flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search timepieces, leather goods, scents..."
                className="input-luxury"
                autoFocus
              />
              <button type="submit" className="btn-luxury-primary whitespace-nowrap">
                Search
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-zavo-ivory border-t border-zavo-grey-light px-6 py-6 space-y-4">
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ZAVO..."
              className="input-luxury"
            />
            <button type="submit" className="btn-luxury-primary px-4">
              Go
            </button>
          </form>
          <div className="flex flex-col space-y-3 text-xs uppercase tracking-[0.2em]">
            <Link to="/shop" onClick={() => setMobileMenuOpen(false)}>
              Shop All
            </Link>
            <Link to="/categories" onClick={() => setMobileMenuOpen(false)}>
              Categories
            </Link>
            <Link to="/track-order" onClick={() => setMobileMenuOpen(false)}>
              Track Order
            </Link>
            <Link to="/about" onClick={() => setMobileMenuOpen(false)}>
              About ZAVO
            </Link>
            <Link to="/contact" onClick={() => setMobileMenuOpen(false)}>
              Contact Us
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
