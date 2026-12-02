import React from 'react';
import { HERO_CONFIG } from '@/config/hero.config';

export const EditorialLabel: React.FC = () => {
  return (
    <div className="hero-editorial-label inline-flex items-center gap-2.5">
      <span
        className="h-1.5 w-1.5 shrink-0 bg-[#2855FF]"
        aria-hidden="true"
      />
      <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#A3A3A3] sm:text-[11px]">
        {HERO_CONFIG.brand.eyebrow}
      </span>
    </div>
  );
};
