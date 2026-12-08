import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { CarouselProgress } from '@/components/services/CarouselProgress';

interface CarouselNavigationProps {
  activeIndex: number;
  total: number;
  serviceNames: string[];
  onPrev: () => void;
  onNext: () => void;
  onSelectIndex: (index: number) => void;
}

export const CarouselNavigation: React.FC<CarouselNavigationProps> = ({
  activeIndex,
  total,
  serviceNames,
  onPrev,
  onNext,
  onSelectIndex,
}) => {
  if (total <= 1) return null;

  const formattedCurrent = String(activeIndex + 1).padStart(2, '0');
  const formattedTotal = String(total).padStart(2, '0');

  return (
    <div className="mt-4 flex min-h-11 flex-col items-center justify-between gap-3 pb-1 sm:flex-row sm:px-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous service"
          className="group flex h-11 w-11 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#14243B] transition-all duration-200 hover:border-[#14243B] hover:bg-[#14243B] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]"
        >
          <ArrowLeft
            className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={onNext}
          aria-label="Next service"
          className="group flex h-11 w-11 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#14243B] transition-all duration-200 hover:border-[#14243B] hover:bg-[#14243B] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]"
        >
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </button>

        <div className="ml-2 font-display text-sm font-semibold text-[#14243B] tabular-nums">
          <span>{formattedCurrent}</span>
          <span className="mx-1.5 text-[#6B7280]">/</span>
          <span className="text-[#6B7280]">{formattedTotal}</span>
        </div>
      </div>

      <CarouselProgress
        total={total}
        activeIndex={activeIndex}
        serviceNames={serviceNames}
        onSelectIndex={onSelectIndex}
      />
    </div>
  );
};
