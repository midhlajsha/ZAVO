import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { ZavoLogo } from './ZavoLogo';

export const Footer: React.FC = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await apiRequest<{ message: string }>('/catalog/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setStatus(res.message);
      setEmail('');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to subscribe right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-zavo-black text-zavo-ivory border-t border-zavo-gold/20 mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          <div className="space-y-4">
            <ZavoLogo variant="light" showTagline={true} />
            <p className="text-sm text-zavo-grey leading-relaxed max-w-xs">
              Curated luxury essentials crafted with architectural precision for modern living across India and beyond.
            </p>
          </div>

          <div>
            <h3 className="text-xs uppercase tracking-[0.22em] text-zavo-gold mb-4 font-sans">
              Boutique
            </h3>
            <ul className="space-y-2.5 text-sm text-zavo-ivory/80">
              <li><Link to="/shop" className="hover:text-zavo-gold transition-colors">Shop All</Link></li>
              <li><Link to="/categories" className="hover:text-zavo-gold transition-colors">Categories</Link></li>
              <li><Link to="/track-order" className="hover:text-zavo-gold transition-colors">Order Tracking</Link></li>
              <li><Link to="/about" className="hover:text-zavo-gold transition-colors">About ZAVO</Link></li>
              <li><Link to="/contact" className="hover:text-zavo-gold transition-colors">Concierge & Contact</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs uppercase tracking-[0.22em] text-zavo-gold mb-4 font-sans">
              Client Policies
            </h3>
            <ul className="space-y-2.5 text-sm text-zavo-ivory/80">
              <li><Link to="/shipping-policy" className="hover:text-zavo-gold transition-colors">Shipping Policy</Link></li>
              <li><Link to="/return-policy" className="hover:text-zavo-gold transition-colors">Return & Refund Policy</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-zavo-gold transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-zavo-gold transition-colors">Terms & Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs uppercase tracking-[0.22em] text-zavo-gold mb-4 font-sans">
              Private Releases
            </h3>
            <p className="text-sm text-zavo-grey mb-4">
              Receive invitations to limited collections and seasonal dispatches.
            </p>
            <form onSubmit={handleSubscribe} className="space-y-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full bg-zavo-charcoal border border-zavo-grey/40 px-4 py-3 text-sm text-zavo-white placeholder:text-zavo-grey focus:border-zavo-gold focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="btn-luxury-gold w-full"
              >
                {submitting ? 'Subscribing...' : 'Subscribe'}
              </button>
              {status && <p className="text-xs text-zavo-gold">{status}</p>}
            </form>
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-zavo-grey/20 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-zavo-grey tracking-wider">
          <p>© {new Date().getFullYear()} ZAVO. All rights reserved.</p>
          <p className="uppercase tracking-[0.25em] text-zavo-gold/80">SHOP BEYOND ORDINARY.</p>
        </div>
      </div>
    </footer>
  );
};
