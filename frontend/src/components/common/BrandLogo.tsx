import React from 'react';
import { cn } from '@/utils/cn';
import { siteConfig } from '@/config/site.config';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ variant = 'dark', compact = false, className }) => {
  const isLight = variant === 'light';

  return (
    <div className={cn('inline-flex items-center gap-3 select-none', className)}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="48"
          height="48"
          rx="4"
          fill={isLight ? '#FFFFFF' : '#0B1B35'}
        />
        <path
          d="M13 13V35H25"
          stroke={isLight ? '#0B1B35' : '#FFFFFF'}
          strokeWidth="3.2"
          strokeLinecap="square"
        />
        <path
          d="M35 16.5C35 14.567 33.433 13 31.5 13H26.5C24.567 13 23 14.567 23 16.5C23 18.433 24.567 20 26.5 20H31.5C33.433 20 35 21.567 35 23.5V26.5C35 28.433 33.433 30 31.5 30H23"
          stroke={isLight ? '#1D4ED8' : '#60A5FA'}
          strokeWidth="2.8"
          strokeLinecap="square"
        />
        <rect x="30" y="32" width="5" height="3" fill={isLight ? '#0B1B35' : '#FFFFFF'} />
      </svg>

      <div className="flex flex-col leading-tight">
        <span
          className={cn(
            'font-display text-base font-bold tracking-tight',
            isLight ? 'text-white' : 'text-navy-900'
          )}
        >
          {siteConfig.companyName}
        </span>
        {!compact && (
          <span
            className={cn(
              'text-[11px] font-medium uppercase tracking-[0.14em]',
              isLight ? 'text-slate-300' : 'text-slate-500'
            )}
          >
            Corporate Advisory & Services
          </span>
        )}
      </div>
    </div>
  );
};
