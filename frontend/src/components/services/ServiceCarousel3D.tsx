import React, { useEffect, useState } from 'react';
import { PerspectiveServiceCard } from '@/components/services/PerspectiveServiceCard';
import { useDragNavigation } from '@/hooks/useDragNavigation';
import type { CorporateService } from '@/types/domain.types';

interface ServiceCarousel3DProps {
  services: CorporateService[];
  activeIndex: number;
  getRelativeOffset: (index: number) => number;
  onSelectIndex: (index: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onViewDetails: (service: CorporateService) => void;
  onPurchase: (service: CorporateService) => void;
  onRequestQuote: (service: CorporateService) => void;
}

export const ServiceCarousel3D: React.FC<ServiceCarousel3DProps> = ({
  services,
  activeIndex,
  getRelativeOffset,
  onSelectIndex,
  onNext,
  onPrev,
  onViewDetails,
  onPurchase,
  onRequestQuote,
}) => {
  const [spreadX, setSpreadX] = useState(330);

  useEffect(() => {
    const updateSpread = () => {
      const w = window.innerWidth;
      if (w < 640) setSpreadX(165);
      else if (w < 1024) setSpreadX(250);
      else setSpreadX(335);
    };
    updateSpread();
    window.addEventListener('resize', updateSpread, { passive: true });
    return () => window.removeEventListener('resize', updateSpread);
  }, []);

  const { dragDeltaX, dragHandlers } = useDragNavigation({
    enabled: services.length > 1,
    onNext,
    onPrev,
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (services.length <= 1) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onPrev();
    }
  };

  const activeService = services[activeIndex];

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Corporate Services 3D Showcase"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      {...dragHandlers}
      className="service-carousel-stage relative mx-auto h-[580px] w-full max-w-[1440px] select-none overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF] rounded-3xl sm:h-[630px]"
    >
      {/* Screen-reader live announcement of active service */}
      <div className="sr-only" aria-live="polite">
        {activeService
          ? `Showing service ${activeIndex + 1} of ${services.length}: ${activeService.name}`
          : ''}
      </div>

      <div className="service-carousel-track relative h-full w-full">
        {services.map((service, index) => (
          <PerspectiveServiceCard
            key={service.id}
            service={service}
            serviceIndex={index}
            offset={getRelativeOffset(index)}
            spreadX={spreadX}
            dragDeltaX={dragDeltaX}
            onSelect={() => onSelectIndex(index)}
            onViewDetails={onViewDetails}
            onPurchase={onPurchase}
            onRequestQuote={onRequestQuote}
          />
        ))}
      </div>
    </div>
  );
};
