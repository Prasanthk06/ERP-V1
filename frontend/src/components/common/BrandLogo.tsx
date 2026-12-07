import React from 'react';
import { cn } from '@/utils/cn';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
  imageless?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'dark',
  compact = false,
  imageless = false,
  className,
}) => {
  const isLight = variant === 'light';

  if (imageless) {
    return (
      <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
        <div className="flex flex-col leading-tight">
          <span
            className={cn(
              'font-display text-base font-extrabold tracking-tight uppercase',
              isLight ? 'text-white' : 'text-[#0B1B35]'
            )}
          >
            Novaline <span className="text-[#2563EB]">Labs</span>
          </span>
          {!compact && (
            <span
              className={cn(
                'text-[10px] font-semibold uppercase tracking-[0.18em]',
                isLight ? 'text-slate-300' : 'text-slate-500'
              )}
            >
              Learn • Build • Innovate
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex items-center select-none',
        isLight && 'rounded-xl bg-white px-2.5 py-1 shadow-sm ring-1 ring-white/25',
        className
      )}
    >
      <img
        src="/logos/novaline-labs-logo.jpg"
        alt="Novaline Labs — Learn Build Innovate"
        className={cn(
          'w-auto object-contain',
          !isLight && 'mix-blend-multiply',
          compact ? 'h-8 sm:h-9' : 'h-11 sm:h-12'
        )}
      />
    </div>
  );
};
