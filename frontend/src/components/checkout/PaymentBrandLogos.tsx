import React from 'react';
import type { PaymentProvider } from '@/types/domain.types';
import { cn } from '@/utils/cn';

interface PaymentLogoProps {
  provider: PaymentProvider;
  className?: string;
}

export const StripeBrandLogo: React.FC<{ className?: string }> = ({ className }) => (
  <span className={cn('inline-flex items-center gap-2', className)} aria-label="Stripe">
    <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect width="28" height="28" rx="6" fill="#635BFF" />
      <path
        d="M13.3 11.2c0-.72.6-1 1.58-1 1.41 0 3.2.43 4.61 1.2V7.1c-1.54-.61-3.07-.85-4.61-.85-3.77 0-6.28 1.97-6.28 5.26 0 5.13 7.06 4.31 7.06 6.53 0 .85-.74 1.13-1.77 1.13-1.53 0-3.5-.63-5.05-1.48v4.36c1.72.74 3.46 1.05 5.05 1.05 3.86 0 6.52-1.91 6.52-5.24-.02-5.54-7.11-4.55-7.11-6.66Z"
        fill="#FFFFFF"
      />
    </svg>
    <span className="font-display text-sm font-extrabold tracking-tight text-[#0A2540]">
      stripe
    </span>
  </span>
);

export const PayPalBrandLogo: React.FC<{ className?: string }> = ({ className }) => (
  <span className={cn('inline-flex items-center gap-2', className)} aria-label="PayPal">
    <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect width="28" height="28" rx="6" fill="#F4F7FB" stroke="#D9E2EC" />
      <path
        d="M10.4 21.5H7.7a.5.5 0 0 1-.49-.58l1.98-12.6a.65.65 0 0 1 .64-.55h4.98c2.63 0 4.33 1.28 3.92 3.87-.48 3.01-2.54 4.33-5.32 4.33h-1.67a.65.65 0 0 0-.64.55l-.7 4.98Z"
        fill="#003087"
      />
      <path
        d="M13.2 22.5h-2.35a.45.45 0 0 1-.44-.52l1.6-10.18a.58.58 0 0 1 .57-.49h4.32c2.28 0 3.74 1.11 3.39 3.35-.41 2.61-2.2 3.76-4.61 3.76h-1.45a.58.58 0 0 0-.57.49l-.46 3.59Z"
        fill="#0079C1"
        fillOpacity="0.9"
      />
    </svg>
    <span className="font-display text-sm font-extrabold tracking-tight">
      <span className="text-[#003087]">Pay</span>
      <span className="text-[#0079C1]">Pal</span>
    </span>
  </span>
);

export const RazorpayBrandLogo: React.FC<{ className?: string }> = ({ className }) => (
  <span className={cn('inline-flex items-center gap-2', className)} aria-label="Razorpay">
    <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect width="28" height="28" rx="6" fill="#072654" />
      <path d="M16.9 6.5L12.6 21.5H8.8L12.1 10.6L16.9 6.5Z" fill="#3395FF" />
      <path d="M19.2 6.5L14.5 21.5H17.6L21.1 10.1L19.2 6.5Z" fill="#FFFFFF" />
    </svg>
    <span className="font-display text-sm font-bold tracking-tight text-[#072654]">
      Razorpay
    </span>
  </span>
);

export const PaymentProviderLogo: React.FC<PaymentLogoProps> = ({ provider, className }) => {
  switch (provider) {
    case 'stripe':
      return <StripeBrandLogo className={className} />;
    case 'paypal':
      return <PayPalBrandLogo className={className} />;
    case 'razorpay':
      return <RazorpayBrandLogo className={className} />;
    default:
      return (
        <span className={cn('text-xs font-semibold uppercase tracking-wider text-slate-600', className)}>
          Pending Gateway
        </span>
      );
  }
};

export const AcceptedRailsStrip: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
    <span className="inline-flex items-center gap-1.5 rounded-sm border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#1A1F71]">
      VISA
    </span>
    <span className="inline-flex items-center gap-1.5 rounded-sm border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700">
      <svg width="18" height="12" viewBox="0 0 18 12" fill="none" aria-hidden="true">
        <circle cx="6.5" cy="6" r="5" fill="#EB001B" fillOpacity="0.9" />
        <circle cx="11.5" cy="6" r="5" fill="#F79E1B" fillOpacity="0.88" />
      </svg>
      Mastercard
    </span>
    <span className="inline-flex items-center rounded-sm border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-navy-900">
      Corporate ACH / Wire
    </span>
  </div>
);
