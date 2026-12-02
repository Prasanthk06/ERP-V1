import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PaymentProviderLogo } from '@/components/checkout/PaymentBrandLogos';
import type { PaymentProvider, PaymentStatus } from '@/types/domain.types';
import { formatCurrency } from '@/utils/formatters';

export type ExtendedPaymentUiState = PaymentStatus | 'retry_payment';

interface PaymentStatePanelProps {
  uiState: ExtendedPaymentUiState;
  orderNumber?: string;
  serviceName?: string;
  amount?: number;
  currency?: string;
  provider?: PaymentProvider;
  errorMessage?: string;
  onRetryPayment?: () => void;
  onReverifyStatus?: () => void;
  onProceedToOnboarding?: () => void;
  onReturnToServices?: () => void;
}

const STATE_CONFIG: Record<
  ExtendedPaymentUiState,
  {
    badge: string;
    badgeVariant: 'neutral' | 'blue' | 'warning' | 'success' | 'danger';
    title: string;
    description: string;
  }
> = {
  order_creation: {
    badge: 'Step 1 • Order Creation',
    badgeVariant: 'neutral',
    title: 'Creating Verified Corporate Order',
    description:
      'Initializing your order record and retrieving authoritative subtotal and tax calculations from the backend.',
  },
  payment_processing: {
    badge: 'Step 2 • Processing',
    badgeVariant: 'blue',
    title: 'Processing Payment Authorization',
    description:
      'Communicating with the selected payment gateway. Do not close or refresh this window.',
  },
  payment_pending: {
    badge: 'Awaiting Confirmation',
    badgeVariant: 'warning',
    title: 'Payment Pending External Confirmation',
    description:
      'The payment provider has accepted the request and is completing settlement. Re-check status to verify completion.',
  },
  payment_verification: {
    badge: 'Verifying Status',
    badgeVariant: 'blue',
    title: 'Verifying Payment With Backend',
    description:
      'Confirming authoritative payment settlement status with Lin and S Corporation backend services.',
  },
  payment_successful: {
    badge: 'Verified & Paid',
    badgeVariant: 'success',
    title: 'Payment Verified Successfully',
    description:
      'Your payment has been confirmed by our backend verification service. Transitioning to your five-question onboarding portal.',
  },
  payment_failed: {
    badge: 'Authorization Failed',
    badgeVariant: 'danger',
    title: 'Payment Was Not Completed',
    description:
      'The payment provider declined or could not authorize this transaction. No onboarding session was activated.',
  },
  payment_cancelled: {
    badge: 'Cancelled',
    badgeVariant: 'neutral',
    title: 'Payment Cancelled by User',
    description:
      'Checkout authorization was cancelled before completion. Your order remains unpaid and can be retried below.',
  },
  network_failure: {
    badge: 'Connection Interrupted',
    badgeVariant: 'danger',
    title: 'Network Failure During Verification',
    description:
      'We lost connectivity before receiving a verified response. Check your current backend order status before retrying.',
  },
  retry_payment: {
    badge: 'Ready to Retry',
    badgeVariant: 'warning',
    title: 'Prepare Payment Retry',
    description:
      'Review your order summary and initiate a fresh authorization attempt with the payment gateway.',
  },
};

export const PaymentStatePanel: React.FC<PaymentStatePanelProps> = ({
  uiState,
  orderNumber,
  serviceName,
  amount,
  currency = 'USD',
  provider,
  errorMessage,
  onRetryPayment,
  onReverifyStatus,
  onProceedToOnboarding,
  onReturnToServices,
}) => {
  const cfg = STATE_CONFIG[uiState];

  const renderIcon = () => {
    switch (uiState) {
      case 'order_creation':
      case 'payment_processing':
      case 'payment_verification':
        return <Loader2 className="h-7 w-7 animate-spin text-corporate-blue" aria-hidden="true" />;
      case 'payment_pending':
        return <Clock className="h-7 w-7 text-amber-600" aria-hidden="true" />;
      case 'payment_successful':
        return <CheckCircle2 className="h-7 w-7 text-emerald-700" aria-hidden="true" />;
      case 'payment_failed':
        return <AlertCircle className="h-7 w-7 text-red-700" aria-hidden="true" />;
      case 'payment_cancelled':
        return <Ban className="h-7 w-7 text-slate-600" aria-hidden="true" />;
      case 'network_failure':
        return <WifiOff className="h-7 w-7 text-red-700" aria-hidden="true" />;
      case 'retry_payment':
        return <RefreshCw className="h-7 w-7 text-amber-700" aria-hidden="true" />;
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="border border-slate-200 bg-white p-8 shadow-card"
    >
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center border border-slate-200 bg-slate-50">
            {renderIcon()}
          </div>
          <div>
            <Badge variant={cfg.badgeVariant}>{cfg.badge}</Badge>
            <h2 className="mt-2 font-display text-2xl font-bold text-navy-900">{cfg.title}</h2>
          </div>
        </div>

        {orderNumber && (
          <div className="flex flex-col items-start gap-2 sm:items-end">
            {provider && provider !== 'unconfirmed' && <PaymentProviderLogo provider={provider} />}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Order Reference
              </p>
              <p className="font-mono text-sm font-bold text-navy-900">{orderNumber}</p>
            </div>
          </div>
        )}
      </div>

      <p className="mt-5 text-sm leading-relaxed text-slate-600">{cfg.description}</p>

      {errorMessage && (
        <div className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-900">
          {errorMessage}
        </div>
      )}

      {(serviceName || typeof amount === 'number') && (
        <div className="mt-6 grid gap-4 border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Selected Service
            </p>
            <p className="mt-1 text-sm font-semibold text-navy-900">{serviceName || '—'}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Backend Payable Amount
            </p>
            <p className="mt-1 font-display text-base font-bold text-navy-900 tabular-nums">
              {typeof amount === 'number' ? formatCurrency(amount, currency) : '—'}
            </p>
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
        <ShieldCheck className="h-4 w-4 text-corporate-blue shrink-0" aria-hidden="true" />
        <span>
          Payment status is verified strictly via backend endpoints. Client state never overrides
          gateway settlement.
        </span>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
        {uiState === 'payment_successful' && onProceedToOnboarding && (
          <Button type="button" size="lg" onClick={onProceedToOnboarding}>
            Continue to 5-Question Onboarding
            <ArrowRight className="h-4 w-4" />
          </Button>
        )}

        {(uiState === 'payment_pending' || uiState === 'network_failure') && onReverifyStatus && (
          <Button type="button" variant="primary" onClick={onReverifyStatus}>
            <RefreshCw className="h-4 w-4" />
            Check Verified Payment Status
          </Button>
        )}

        {(uiState === 'payment_failed' ||
          uiState === 'payment_cancelled' ||
          uiState === 'network_failure' ||
          uiState === 'retry_payment') &&
          onRetryPayment && (
            <Button
              type="button"
              variant={uiState === 'network_failure' ? 'outline' : 'primary'}
              onClick={onRetryPayment}
            >
              <RefreshCw className="h-4 w-4" />
              Retry Payment
            </Button>
          )}

        {onReturnToServices && uiState !== 'payment_successful' && (
          <Button type="button" variant="ghost" onClick={onReturnToServices}>
            Return to Services
          </Button>
        )}
      </div>
    </div>
  );
};
