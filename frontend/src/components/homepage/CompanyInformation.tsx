import React from 'react';
import { HERO_CONFIG } from '@/config/hero.config';

export const CompanyInformation: React.FC = () => {
  return (
    <aside
      aria-label="Corporate Summary"
      className="hero-company-info max-w-[260px] space-y-2 text-left"
    >
      <p className="font-editorial-sans text-xs font-medium tracking-wider text-[#2855FF]">
        {HERO_CONFIG.brand.year}
      </p>
      <div className="space-y-0.5 text-[11px] leading-relaxed text-[#A3A3A3]">
        {HERO_CONFIG.brand.infoLines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </aside>
  );
};
