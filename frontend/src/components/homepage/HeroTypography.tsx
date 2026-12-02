import React from 'react';
import { HERO_CONFIG } from '@/config/hero.config';
import { EditorialLabel } from '@/components/homepage/EditorialLabel';

export const HeroTypography: React.FC = () => {
  const { firstLine, secondAccent, secondPrimary } = HERO_CONFIG.headline;

  return (
    <div className="relative z-10 w-full">
      {/* First line offset ~13% from left viewport edge, cleanly left of sculpture */}
      <div className="lg:pl-[13%]">
        <div className="mb-2.5 sm:mb-3">
          <EditorialLabel />
        </div>

        <h1 className="font-editorial-sans font-light leading-[0.98] tracking-[-0.03em] text-[#F5F5F5]">
          <span className="block overflow-hidden">
            <span className="hero-line-1 block text-[clamp(2.85rem,6.5vw,6.25rem)]">
              {firstLine}
            </span>
          </span>

          {/* Second line offset ~33% from left edge on ONE horizontal line below sculpture */}
          <span className="mt-1 block overflow-hidden lg:mt-4 lg:pl-[23%]">
            <span className="hero-line-2 block text-[clamp(2.6rem,6.3vw,6.15rem)] lg:whitespace-nowrap">
              <span className="text-[#2855FF]">{secondAccent}</span>{' '}
              <span className="text-[#F5F5F5]">{secondPrimary}</span>
            </span>
          </span>
        </h1>
      </div>
    </div>
  );
};
