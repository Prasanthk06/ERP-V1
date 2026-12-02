import React from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/utils/cn';

interface ServiceFiltersProps {
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

export const ServiceFilters: React.FC<ServiceFiltersProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
}) => {
  const reducedMotion = useReducedMotion();

  if (categories.length <= 1) return null;

  return (
    <div
      className="services-reveal flex flex-wrap gap-2"
      role="tablist"
      aria-label="Filter services by category"
    >
      {categories.map((cat) => {
        const isActive = selectedCategory === cat;
        return (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectCategory(cat)}
            className={cn(
              'relative rounded-full border px-4 py-2 text-xs font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]',
              isActive
                ? 'border-[#14243B] text-white'
                : 'border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#14243B]/40 hover:text-[#111827]'
            )}
          >
            {isActive &&
              (reducedMotion ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[#14243B]"
                />
              ) : (
                <motion.span
                  layoutId="service-filter-pill"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[#14243B]"
                />
              ))}
            <span className="relative z-10">{cat}</span>
          </button>
        );
      })}
    </div>
  );
};
