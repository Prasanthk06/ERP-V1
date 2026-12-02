import React from 'react';
import { cn } from '@/utils/cn';

interface LoadingSpinnerProps {
  label?: string;
  fullScreen?: boolean;
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  label = 'Loading view...',
  fullScreen = false,
  className,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-slate-600',
        fullScreen ? 'min-h-screen bg-white' : 'py-12',
        className
      )}
    >
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-navy-900" />
      <span className="text-sm font-medium text-slate-600">{label}</span>
    </div>
  );
};
