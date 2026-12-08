import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { PerspectiveServiceCard } from '@/components/services/PerspectiveServiceCard';
import { useDragNavigation } from '@/hooks/useDragNavigation';
import { useWebGLSupport } from '@/hooks/useWebGLSupport';
import type { CorporateService } from '@/types/domain.types';

const ServiceCoverflowCanvas = lazy(
  () => import('@/components/services/ServiceCoverflowCanvas')
);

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
  const stageRef = useRef<HTMLDivElement>(null);
  const webglSupported = useWebGLSupport();
  const [spreadX, setSpreadX] = useState(345);
  const [stageSize, setStageSize] = useState({ width: 1200, height: 600 });

  useEffect(() => {
    const updateSpread = () => {
      const w = window.innerWidth;
      if (w < 640) setSpreadX(155);
      else if (w < 1024) setSpreadX(245);
      else setSpreadX(345);
    };
    updateSpread();
    window.addEventListener('resize', updateSpread, { passive: true });
    return () => window.removeEventListener('resize', updateSpread);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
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
      ref={stageRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Corporate Services 3D Showcase"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      {...dragHandlers}
      className="service-carousel-stage relative mx-auto h-[510px] w-full max-w-[1440px] select-none overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF] rounded-3xl sm:h-[540px]"
    >
      {/* Screen-reader live announcement of active service */}
      <div className="sr-only" aria-live="polite">
        {activeService
          ? `Showing service ${activeIndex + 1} of ${services.length}: ${activeService.name}`
          : ''}
      </div>

      {/* Studio floor contact reflection arc beneath Coverflow deck */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto h-10 w-[56%] rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.16)_0%,rgba(40,85,255,0.06)_50%,transparent_80%)] blur-lg"
      />

      <div className="service-carousel-track relative h-full w-full">
        {services.map((service, index) => (
          <PerspectiveServiceCard
            key={service.id}
            service={service}
            serviceIndex={index}
            offset={getRelativeOffset(index)}
            spreadX={spreadX}
            dragDeltaX={dragDeltaX}
            webglActive={webglSupported}
            onSelect={() => onSelectIndex(index)}
            onViewDetails={onViewDetails}
            onPurchase={onPurchase}
            onRequestQuote={onRequestQuote}
          />
        ))}
      </div>

      {webglSupported && (
        <Suspense fallback={null}>
          <ServiceCoverflowCanvas
            services={services}
            getRelativeOffset={getRelativeOffset}
            spreadX={spreadX}
            dragDeltaX={dragDeltaX}
            stageWidth={stageSize.width}
            stageHeight={stageSize.height}
          />
        </Suspense>
      )}
    </div>
  );
};
