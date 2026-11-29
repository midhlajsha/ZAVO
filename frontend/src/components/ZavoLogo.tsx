import React from 'react';
import { Link } from 'react-router-dom';

interface ZavoLogoProps {
  showTagline?: boolean;
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
}

export const ZavoLogo: React.FC<ZavoLogoProps> = ({
  showTagline = false,
  variant = 'dark',
  size = 'md',
}) => {
  const textColor = variant === 'light' ? 'text-zavo-white' : 'text-zavo-black';
  const sizeClass =
    size === 'lg' ? 'text-3xl tracking-[0.35em]' : size === 'sm' ? 'text-xl tracking-[0.25em]' : 'text-2xl tracking-[0.3em]';

  return (
    <Link to="/" className="inline-flex flex-col items-start group focus:outline-none">
      <span className={`font-display font-semibold uppercase ${sizeClass} ${textColor} transition-colors group-hover:text-zavo-gold`}>
        ZAVO
      </span>
      {showTagline && (
        <span className="text-[9px] tracking-[0.28em] uppercase text-zavo-gold mt-0.5">
          SHOP BEYOND ORDINARY.
        </span>
      )}
    </Link>
  );
};
