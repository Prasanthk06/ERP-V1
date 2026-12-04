import React from 'react';
import { cn } from '@/utils/cn';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'dark',
  compact = false,
  className,
}) => {
  const isLight = variant === 'light';
  const bracketColor = isLight ? '#FFFFFF' : '#0B1B35';
  const pencilBodyColor = isLight ? '#FFFFFF' : '#0B1B35';
  const pencilAccentColor = isLight ? '#60A5FA' : '#2563EB';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="38"
        height="32"
        viewBox="0 0 48 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M14 10L4 20L14 30"
          stroke={bracketColor}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M34 10L44 20L34 30"
          stroke={bracketColor}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform="translate(24 20) rotate(26)">
          <rect x="-2.8" y="-12.5" width="5.6" height="3" rx="1" fill={pencilAccentColor} />
          <rect x="-2.8" y="-8.2" width="5.6" height="14.5" rx="0.5" fill={pencilBodyColor} />
          <polygon points="-2.8,7.4 2.8,7.4 0,13" fill={pencilAccentColor} />
        </g>
      </svg>

      <div className="flex flex-col leading-tight">
        <span
          className={cn(
            'font-display text-base font-extrabold tracking-tight',
            isLight ? 'text-white' : 'text-[#0B1B35]'
          )}
        >
          Lin &amp; S Corporation
        </span>
        {!compact && (
          <span
            className={cn(
              'text-[10px] font-semibold uppercase tracking-[0.16em]',
              isLight ? 'text-slate-300' : 'text-slate-500'
            )}
          >
            Technical Support &amp; Infrastructure
          </span>
        )}
      </div>
    </div>
  );
};
