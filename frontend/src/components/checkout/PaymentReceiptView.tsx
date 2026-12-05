import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  Loader2,
  Printer,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/Button';
import { PaymentProviderLogo } from '@/components/checkout/PaymentBrandLogos';
import type { ExtendedPaymentUiState } from '@/components/checkout/PaymentStatePanel';
import { siteConfig } from '@/config/site.config';
import type { PaymentProvider } from '@/types/domain.types';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';
import { cn } from '@/utils/cn';

interface PaymentReceiptViewProps {
  uiState: ExtendedPaymentUiState;
  orderId: string;
  orderNumber?: string;
  serviceId?: string;
  serviceName?: string;
  customerName?: string;
  customerEmail?: string;
  companyName?: string;
  subtotal?: number;
  taxAmount?: number;
  finalPayableAmount?: number;
  currency?: string;
  provider?: PaymentProvider;
  createdAt?: string;
  verifiedAt?: string;
  errorMessage?: string;
  onRetryPayment?: () => void;
  onReverifyStatus?: () => void;
  onProceedToOnboarding?: () => void;
  onReturnToServices?: () => void;
}

const PROVIDER_DISPLAY: Record<PaymentProvider, string> = {
  stripe: 'Stripe',
  paypal: 'PayPal',
  razorpay: 'Razorpay',
  unconfirmed: 'Corporate Gateway',
};

const STATUS_DETAILS: Record<
  ExtendedPaymentUiState,
  {
    pillLabel: string;
    heading: string;
    message: string;
    pillClass: string;
    stage: 1 | 2 | 3;
    terminalLabel?: string;
  }
> = {
  order_creation: {
    pillLabel: 'Order Drafted',
    heading: 'Creating Verified Corporate Order',
    message:
      'Order specification has been initialized and is awaiting gateway payment submission.',
    pillClass: 'bg-slate-100 text-slate-800 border-slate-200',
    stage: 1,
  },
  payment_processing: {
    pillLabel: 'Payment Processing',
    heading: 'Processing Payment Authorization',
    message:
      'The payment provider has received the authorization attempt and is completing settlement.',
    pillClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    stage: 2,
  },
  payment_pending: {
    pillLabel: 'Payment Processing',
    heading: 'Payment Pending External Confirmation',
    message:
      'The payment gateway accepted the payment request and is finalizing confirmation.',
    pillClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    stage: 2,
  },
  payment_verification: {
    pillLabel: 'Verifying Settlement',
    heading: 'Verifying Payment With Backend',
    message:
      'Confirming authoritative settlement status with Lin and S Corporation backend services.',
    pillClass: 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]',
    stage: 2,
  },
  payment_successful: {
    pillLabel: 'Paid & Verified',
    heading: 'Payment Verified Successfully',
    message:
      'Payment authorization has been confirmed by our backend verification service.',
    pillClass: 'bg-[#D1FAE5] text-[#065F46] border-[#A7F3D0]',
    stage: 3,
    terminalLabel: 'Paid',
  },
  payment_failed: {
    pillLabel: 'Authorization Failed',
    heading: 'Payment Was Not Completed',
    message:
      'The payment provider declined or could not authorize this transaction. No onboarding session was activated.',
    pillClass: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]',
    stage: 3,
    terminalLabel: 'Failed',
  },
  payment_cancelled: {
    pillLabel: 'Payment Cancelled',
    heading: 'Payment Cancelled by User',
    message:
      'Checkout authorization was cancelled prior to settlement. Your order remains unpaid.',
    pillClass: 'bg-slate-100 text-slate-700 border-slate-300',
    stage: 3,
    terminalLabel: 'Cancelled',
  },
  network_failure: {
    pillLabel: 'Connection Interrupted',
    heading: 'Network Failure During Verification',
    message:
      'Connectivity was interrupted before verification completed. Re-check status before retrying.',
    pillClass: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]',
    stage: 2,
    terminalLabel: 'Unverified',
  },
  retry_payment: {
    pillLabel: 'Ready to Retry',
    heading: 'Prepare Payment Retry',
    message:
      'Review the invoice breakdown and initiate a fresh authorization attempt.',
    pillClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    stage: 2,
  },
};

function formatDecimal(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const PaymentReceiptView: React.FC<PaymentReceiptViewProps> = ({
  uiState,
  orderId,
  orderNumber,
  serviceId,
  serviceName = 'Corporate Advisory Engagement',
  customerName = 'Corporate Client',
  customerEmail,
  companyName = 'Client Organization',
  subtotal,
  taxAmount,
  finalPayableAmount = 0,
  currency = 'USD',
  provider = 'unconfirmed',
  createdAt,
  verifiedAt,
  errorMessage,
  onRetryPayment,
  onReverifyStatus,
  onProceedToOnboarding,
  onReturnToServices,
}) => {
  const [actionsOpen, setActionsOpen] = useState(false);

  const details = STATUS_DETAILS[uiState];
  const providerLabel = PROVIDER_DISPLAY[provider] || 'Corporate Gateway';
  const refCode = orderNumber || orderId;

  const computedSubtotal =
    typeof subtotal === 'number'
      ? subtotal
      : Math.round((finalPayableAmount / 1.08) * 100) / 100;
  const computedTax =
    typeof taxAmount === 'number'
      ? taxAmount
      : Math.max(0, Math.round((finalPayableAmount - computedSubtotal) * 100) / 100);
  const taxRatePercent =
    computedSubtotal > 0 ? Math.round((computedTax / computedSubtotal) * 100) : 8;

  const issuedDateStr = formatDate(createdAt || verifiedAt || new Date().toISOString());
  const verifiedDateStr = formatDate(verifiedAt || createdAt || new Date().toISOString());

  const handlePrint = () => {
    setActionsOpen(false);
    window.print();
  };

  const handleCopyRef = async () => {
    setActionsOpen(false);
    try {
      await navigator.clipboard.writeText(refCode);
      toast.success(`Copied reference ${refCode}`);
    } catch {
      toast.info(`Reference: ${refCode}`);
    }
  };

  const handleDownloadReceipt = () => {
    setActionsOpen(false);
    const lines = [
      `${siteConfig.companyName} — OFFICIAL PAYMENT RECEIPT`,
      `====================================================`,
      `Receipt / Invoice Number: ${refCode}`,
      `Order ID: ${orderId}`,
      `Issued Date: ${issuedDateStr}`,
      `Verified Date: ${verifiedDateStr}`,
      `Status: ${details.pillLabel} (${details.heading})`,
      ``,
      `Billed To:`,
      `  ${customerName}`,
      `  ${companyName}`,
      customerEmail ? `  ${customerEmail}` : '',
      ``,
      `Line Items:`,
      `  1 Engagement | ${serviceName}`,
      `  Net Subtotal: ${formatCurrency(computedSubtotal, currency)}`,
      `  Tax (${taxRatePercent}%): ${formatCurrency(computedTax, currency)}`,
      `  Total (${currency}): ${formatCurrency(finalPayableAmount, currency)}`,
      ``,
      `Payment Details:`,
      `  Provider: ${providerLabel}`,
      `  Payment Reference: ${refCode}`,
      `  Company Registration: Pending Final Sign-Off`,
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${refCode}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Downloaded receipt-${refCode}.txt`);
  };

  const renderStatusIcon = () => {
    switch (uiState) {
      case 'order_creation':
      case 'payment_processing':
      case 'payment_verification':
        return <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />;
      case 'payment_pending':
      case 'retry_payment':
        return <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'payment_successful':
        return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'payment_failed':
        return <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'payment_cancelled':
        return <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'network_failure':
        return <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />;
    }
  };

  const thirdStepLabel = details.terminalLabel || 'Paid';
  const stepItems = [
    { num: 1, label: 'Draft' },
    { num: 2, label: 'Sent' },
    { num: 3, label: thirdStepLabel },
  ] as const;

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left 8-col Main Receipt Document & Status Stepper */}
      <div className="lg:col-span-8 space-y-5">
        {/* Top Status Stepper Bar + Actions Dropdown */}
        <div className="print-hidden relative flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-300 bg-[#ECEFF4] px-3 py-2 shadow-subtle">
          <nav aria-label="Receipt lifecycle stages" className="flex flex-wrap items-center gap-1 sm:gap-2">
            {stepItems.map((step, idx) => {
              const isCurrent = details.stage === step.num;
              const isComplete = details.stage > step.num;
              const isDanger =
                isCurrent && (uiState === 'payment_failed' || uiState === 'network_failure');

              return (
                <React.Fragment key={step.label}>
                  <div
                    className={cn(
                      'inline-flex items-center gap-2 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors',
                      isCurrent
                        ? 'bg-white text-navy-900 font-semibold shadow-sm'
                        : isComplete
                          ? 'text-navy-900'
                          : 'text-slate-500'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-3.5 w-3.5 items-center justify-center rounded-full border',
                        isDanger
                          ? 'border-red-600 bg-red-50'
                          : isCurrent
                            ? 'border-emerald-600 bg-emerald-50'
                            : isComplete
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-400 bg-slate-200'
                      )}
                    >
                      {isComplete ? (
                        <Check className="h-2.5 w-2.5" />
                      ) : (
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            isDanger
                              ? 'bg-red-600'
                              : isCurrent
                                ? 'bg-emerald-600'
                                : 'bg-slate-400'
                          )}
                        />
                      )}
                    </span>
                    <span>{step.label}</span>
                  </div>
                  {idx < stepItems.length - 1 && (
                    <span aria-hidden="true" className="text-slate-400 text-xs select-none">
                      /
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          <div className="relative">
            <button
              type="button"
              onClick={() => setActionsOpen((prev) => !prev)}
              aria-expanded={actionsOpen}
              className="inline-flex items-center gap-1.5 rounded-sm border border-slate-300 bg-gradient-to-b from-white to-slate-100 px-3.5 py-1.5 text-xs font-semibold text-[#1D4ED8] shadow-sm transition-colors hover:border-slate-400 hover:text-navy-900"
            >
              <span>Actions</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {actionsOpen && (
              <div
                role="menu"
                className="absolute right-0 z-20 mt-1.5 w-52 rounded-sm border border-slate-300 bg-white py-1 shadow-elevated"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handlePrint}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-navy-900"
                >
                  <Printer className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleDownloadReceipt}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-navy-900"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  Download Receipt (.txt)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleCopyRef}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-navy-900"
                >
                  <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  Copy Reference ({refCode})
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Formal Paper Invoice / Receipt Sheet */}
        <article
          id="printable-payment-receipt"
          aria-label={`Payment receipt ${refCode}`}
          className="border border-slate-300 bg-white p-7 shadow-[0_10px_28px_-10px_rgba(11,27,53,0.18)] sm:p-10"
        >
          {/* Header: Brand Wordmark + Corporate Address */}
          <div className="flex flex-col justify-between gap-6 border-b border-slate-300 pb-7 sm:flex-row sm:items-start">
            <div>
              <BrandLogo />
            </div>

            <div className="text-left text-xs leading-relaxed text-slate-700 sm:text-right">
              <p className="font-display text-sm font-bold text-navy-900">
                {siteConfig.companyName}
              </p>
              <p>{siteConfig.contact.addressLine1}</p>
              <p>{siteConfig.contact.addressLine2}</p>
              <p>{siteConfig.contact.email}</p>
              <p className="mt-2 font-medium text-slate-600">
                Tax / Registry ID: Pending Sign-Off
              </p>
            </div>
          </div>

          {/* Recipient Details + Receipt Number & Dates */}
          <div className="mt-7 flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
            <div className="text-xs leading-relaxed text-slate-700 sm:pl-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Billed To
              </p>
              <p className="mt-1 font-semibold text-navy-900">{customerName}</p>
              <p>{companyName}</p>
              {customerEmail && <p>{customerEmail}</p>}
            </div>

            <div className="text-left sm:text-right">
              <h1 className="font-display text-xl font-normal tracking-tight text-navy-900 sm:text-2xl">
                RECEIPT <span className="font-bold">{refCode}</span>
              </h1>
              <p className="mt-1.5 text-sm font-medium text-navy-900">{issuedDateStr}</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Settlement: {providerLabel} Authorization
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Verified status updated {verifiedDateStr}
              </p>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="mt-10 overflow-x-auto">
            <table className="min-w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-400 text-navy-900">
                  <th className="py-2 pr-3 text-left font-bold">Quantity</th>
                  <th className="py-2 px-3 text-left font-bold">Details</th>
                  <th className="py-2 px-3 text-right font-bold">Unit Price ({currency})</th>
                  <th className="py-2 px-3 text-right font-bold">Tax</th>
                  <th className="py-2 pl-3 text-right font-bold">Net Subtotal ({currency})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 tabular-nums">
                <tr className="bg-slate-100/80 text-slate-800">
                  <td className="py-2.5 pr-3 whitespace-nowrap">1 Engagement</td>
                  <td className="py-2.5 px-3 font-medium text-navy-900">{serviceName}</td>
                  <td className="py-2.5 px-3 text-right">{formatDecimal(computedSubtotal)}</td>
                  <td className="py-2.5 px-3 text-right">{taxRatePercent}%</td>
                  <td className="py-2.5 pl-3 text-right font-medium">
                    {formatDecimal(computedSubtotal)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={3} />
                  <td className="py-2 px-3 text-right font-medium text-slate-600">Net Total</td>
                  <td className="py-2 pl-3 text-right font-medium text-navy-900">
                    {formatDecimal(computedSubtotal)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={3} />
                  <td className="py-2 px-3 text-right font-medium text-slate-600">Tax</td>
                  <td className="py-2 pl-3 text-right font-medium text-navy-900">
                    {formatDecimal(computedTax)}
                  </td>
                </tr>
                <tr className="border-t border-b border-slate-400 text-navy-900">
                  <td colSpan={3} />
                  <td className="py-2.5 px-3 text-right font-bold">{currency} Total</td>
                  <td className="py-2.5 pl-3 text-right font-bold">
                    {formatCurrency(finalPayableAmount, currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Payment Details & Corporate Metadata Footer */}
          <div className="mt-10 grid gap-8 border-t border-slate-200 pt-7 sm:grid-cols-2">
            <div>
              <h2 className="font-display text-lg font-bold text-navy-900">Payment Details</h2>
              <div className="mt-2.5 space-y-1 text-xs leading-relaxed text-slate-700">
                <p className="font-medium text-navy-900">{providerLabel}</p>
                <p>
                  <span className="font-bold text-navy-900">Gateway Order ID:</span>{' '}
                  <span className="font-mono">{orderId}</span>
                </p>
                <p>
                  <span className="font-bold text-navy-900">Payment Reference:</span>{' '}
                  <span className="font-mono">{refCode}</span>
                </p>
                <p>
                  <span className="font-bold text-navy-900">Settlement State:</span>{' '}
                  {details.pillLabel}
                </p>
              </div>
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-navy-900">Other Information</h2>
              <div className="mt-2.5 space-y-1 text-xs leading-relaxed text-slate-700">
                <p>
                  <span className="font-bold text-navy-900">Company Registration Number:</span>{' '}
                  Pending Final Sign-Off
                </p>
                {serviceId && (
                  <p>
                    <span className="font-bold text-navy-900">Service Code:</span>{' '}
                    <span className="font-mono">{serviceId}</span>
                  </p>
                )}
                <p>
                  <span className="font-bold text-navy-900">Verification Timestamp:</span>{' '}
                  {verifiedAt ? formatDateTime(verifiedAt) : issuedDateStr}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-7 flex items-start gap-2 text-xs font-semibold text-navy-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-corporate-blue" aria-hidden="true" />
            <p>
              Official corporate receipt generated by {siteConfig.companyName}. Authoritative
              payment status is verified strictly via backend endpoints.
            </p>
          </div>
        </article>
      </div>

      {/* Right 4-col Metadata Summary + Live Gateway Status Card */}
      <aside className="print-hidden lg:col-span-4 space-y-5">
        {/* Top Metadata Card (Total value, Created, Verified, Contact, Links) */}
        <div className="rounded-md border border-slate-300 bg-[#ECEFF4] p-5 shadow-subtle">
          <p className="text-xs font-medium text-slate-600">Total value</p>
          <p className="mt-0.5 font-display text-3xl font-bold tracking-tight text-navy-900 tabular-nums">
            {formatCurrency(finalPayableAmount, currency)}
          </p>

          <dl className="mt-5 space-y-3 text-xs">
            <div>
              <dt className="text-slate-600">Created</dt>
              <dd className="mt-0.5 font-bold text-navy-900">{issuedDateStr}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Verified</dt>
              <dd className="mt-0.5 font-bold text-navy-900">{verifiedDateStr}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Contact</dt>
              <dd className="mt-0.5 font-semibold text-[#1D4ED8]">
                {companyName || customerName}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Receipt Actions</dt>
              <dd className="mt-1 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1 text-left font-semibold text-[#1D4ED8] hover:underline"
                >
                  Print / Save PDF <span aria-hidden="true">→</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReceipt}
                  className="inline-flex items-center gap-1 text-left font-semibold text-[#1D4ED8] hover:underline"
                >
                  Download Receipt <span aria-hidden="true">→</span>
                </button>
              </dd>
            </div>
          </dl>
        </div>

        {/* Highlighted Bottom White Payment Status Card (matching PayPal payment status panel) */}
        <div
          role="status"
          aria-live="polite"
          className="rounded-md border border-slate-300 bg-white p-5 shadow-card"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-navy-900">
              {providerLabel} payment status
            </h2>
            {provider && provider !== 'unconfirmed' && <PaymentProviderLogo provider={provider} />}
          </div>

          <div
            className={cn(
              'mt-4 flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-xs font-bold',
              details.pillClass
            )}
          >
            {renderStatusIcon()}
            <span>{details.pillLabel}</span>
          </div>

          <p className="mt-4 text-xs font-bold text-navy-900">{details.heading}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
            {providerLabel} verification for <span className="font-semibold">{customerName}</span>{' '}
            ({verifiedDateStr}): {details.message}
          </p>

          {errorMessage && (
            <div className="mt-3 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-900">
              {errorMessage}
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5 border-t border-slate-200 pt-4">
            {uiState === 'payment_successful' && onProceedToOnboarding && (
              <Button type="button" size="lg" className="w-full" onClick={onProceedToOnboarding}>
                Continue to 5-Question Onboarding
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}

            {(uiState === 'payment_pending' || uiState === 'network_failure') &&
              onReverifyStatus && (
                <Button type="button" variant="primary" className="w-full" onClick={onReverifyStatus}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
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
                  className="w-full"
                  onClick={onRetryPayment}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Retry Payment
                </Button>
              )}

            {onReturnToServices && uiState !== 'payment_successful' && (
              <Button type="button" variant="ghost" className="w-full" onClick={onReturnToServices}>
                Return to Services
              </Button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
