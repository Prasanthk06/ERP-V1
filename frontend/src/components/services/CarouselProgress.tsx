import React from 'react';
import { cn } from '@/utils/cn';

interface CarouselProgressProps {
  total: number;
  activeIndex: number;
  serviceNames: string[];
  onSelectIndex: (index: number) => void;
}

export const CarouselProgress: React.FC<CarouselProgressProps> = ({
  total,
  activeIndex,
  serviceNames,
  onSelectIndex,
}) => {
  if (total <= 1) return null;

  return (
    <div className="flex items-center gap-2" role="tablist" aria-label="Select service card">
      {Array.from({ length: total }).map((_, idx) => {
        const isActive = idx === activeIndex;
        return (
          <button
            key={idx}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={`Select service 0${idx + 1}: ${serviceNames[idx] || ''}`}
            onClick={() => onSelectIndex(idx)}
            className={cn(
              'h-2 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]',
              isActive
                ? 'w-8 bg-[#14243B]'
                : 'w-2 bg-[#DCE5F0] hover:bg-[#6B7280]'
            )}
          />
        );
      })}
    </div>
  );
};
