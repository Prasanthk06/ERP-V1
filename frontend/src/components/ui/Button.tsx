import React from 'react';
import { cn } from '@/utils/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading = false, disabled, children, ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-navy-900 text-white hover:bg-navy-800 active:bg-navy-950 border border-navy-900 shadow-subtle',
      secondary:
        'bg-corporate-blue text-white hover:bg-corporate-blueHover border border-corporate-blue shadow-subtle',
      outline:
        'bg-white text-navy-900 border border-slate-300 hover:border-navy-900 hover:bg-slate-50',
      ghost: 'bg-transparent text-slate-700 hover:bg-slate-100 hover:text-navy-900 border border-transparent',
      danger: 'bg-red-700 text-white hover:bg-red-800 border border-red-700',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-9 px-3.5 text-xs font-medium',
      md: 'h-11 px-5 text-sm font-medium',
      lg: 'h-12 px-7 text-sm font-semibold',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-corporate-blue focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {isLoading && (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
