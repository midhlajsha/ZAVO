import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function normalizeWhatsAppDigits(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

export const WhatsAppButton: React.FC = () => {
  const { settings } = useStore();
  const phone = normalizeWhatsAppDigits(
    import.meta.env.VITE_WHATSAPP_NUMBER || settings.whatsappNumber || settings.supportPhone
  );

  if (!phone) return null;

  const message = encodeURIComponent(
    'Hello ZAVO Concierge, I would like assistance with a product or order.'
  );

  return (
    <a
      href={`https://wa.me/${phone}?text=${message}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex items-center gap-2 bg-zavo-black text-zavo-ivory border border-zavo-gold/50 px-4 py-3 shadow-lg hover:bg-zavo-gold hover:text-zavo-black transition-colors text-xs uppercase tracking-[0.18em]"
    >
      <MessageCircle className="w-4 h-4" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
};
