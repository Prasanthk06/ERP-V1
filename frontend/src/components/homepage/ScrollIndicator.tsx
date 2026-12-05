import React from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/utils/cn';

interface ScrollIndicatorProps {
  onScrollDown: () => void;
}

/**
 * Minimal bottom-center scroll cue: electric blue dot -> animated vertical line -> Scroll Down.
 */
export const ScrollIndicator: React.FC<ScrollIndicatorProps> = ({ onScrollDown }) => {
  const reducedMotion = useReducedMotion();

  return (
    <button
      type="button"
      onClick={onScrollDown}
      className="hero-scroll-indicator group relative z-20 inline-flex flex-col items-center gap-2.5 rounded-sm px-3 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]"
      aria-label="Scroll down to explore Lin and S Corporation"
    >
      <span
        aria-hidden="true"
        className={cn(
          'h-1.5 w-1.5 rounded-full bg-[#2855FF]',
          !reducedMotion && 'animate-scroll-dot'
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'h-8 w-px bg-gradient-to-b from-[#2855FF] via-white/40 to-transparent sm:h-10',
          !reducedMotion && 'animate-scroll-line'
        )}
      />
      <span className="text-[10px] font-medium tracking-[0.06em] text-[#2855FF] transition-colors group-hover:text-[#C9E0FF]">
        Scroll Down
      </span>
    </button>
  );
};
