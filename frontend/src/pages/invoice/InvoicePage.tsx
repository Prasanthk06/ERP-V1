import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { useParams } from 'react-router-dom';

import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Loader2,
  Mail,
  RefreshCw,
  Receipt,
  ShieldCheck,
} from 'lucide-react';

import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { PayPalBrandLogo } from '@/components/checkout/PaymentBrandLogos';
import { siteConfig } from '@/config/site.config';
import { invoiceService } from '@/services/invoice.service';

import type {
  PublicInvoice,
  PayPalCaptureResult,
} from '@/services/invoice.service';

import { cn } from '@/utils/cn';

import {
  PayPalCardCheckout
} from '@/components/payment/PayPalCardCheckout';

// ==================== PAYMENT STATUS ====================

function getStatusMeta(
  status: string,
  paymentAvailable: boolean
) {
  switch (status) {
    case 'PAID':
      return {
        stage: 3 as const,
        terminalLabel: 'Paid',
        pillLabel: 'Payment Completed',
        pillClass:
          'border-[#A7F3D0] bg-[#D1FAE5] text-[#065F46]',
        summary:
          'Your payment has been successfully received and verified.',
      };

    case 'PROCESSING':
      return {
        stage: 2 as const,
        terminalLabel: 'Paid',
        pillLabel: 'Payment Processing',
        pillClass:
          'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]',
        summary:
          'Your payment has not yet been confirmed. You can resume checkout or verify the existing transaction.',
      };

    case 'CANCELLED':
    case 'REFUNDED':
      return {
        stage: 3 as const,
        terminalLabel:
          status === 'REFUNDED'
            ? 'Refunded'
            : 'Cancelled',
        pillLabel:
          status === 'REFUNDED'
            ? 'Refunded'
            : 'Cancelled',
        pillClass:
          'border-slate-300 bg-slate-100 text-slate-700',
        summary:
          `This invoice is marked as ${status.toLowerCase()}.`,
      };

    case 'DRAFT':
      return {
        stage: 1 as const,
        terminalLabel: 'Paid',
        pillLabel: 'Draft Invoice',
        pillClass:
          'border-slate-300 bg-slate-100 text-slate-700',
        summary:
          'Draft prepared by support engineering and pending publication.',
      };

    case 'SENT':
    default:
      return {
        stage: 2 as const,
        terminalLabel: 'Paid',
        pillLabel: paymentAvailable
          ? 'Awaiting Payment'
          : 'Online Payment Unavailable',
        pillClass:
          'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]',
        summary: paymentAvailable
          ? 'Invoice published and ready for online settlement via PayPal.'
          : 'Your invoice has been published, but online payment is currently unavailable.',
      };
  }
}

// ==================== PAYMENT HELPERS ====================

type PaymentUiState =
  | 'idle'
  | 'creating'
  | 'verifying'
  | 'pending'
  | 'cancelled'
  | 'failed'
  | 'completed';

function getErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const apiError = error as {
      response?: {
        data?: {
          message?: string;
        };
      };
      message?: string;
    };

    return (
      apiError.response?.data?.message ||
      apiError.message ||
      'Unable to process payment.'
    );
  }

  return 'Unable to process payment. Please retry.';
}

function getSafePayPalUrl(value: string | null) {
  if (!value) return null;

  try {
    const url = new URL(value);

    const allowedHosts = [
      'sandbox.paypal.com',
      'www.sandbox.paypal.com',
    ];

    if (
      url.protocol !== 'https:' ||
      !allowedHosts.includes(url.hostname) ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}


// ==================== EXPIRED INVOICE ====================

type RenewalState = 'checking' | 'ready' | 'sending' | 'requested' | 'unavailable' | 'failed';

function ExpiredInvoicePage({
  token,
  paymentBusy,
}: {
  token: string;
  paymentBusy: boolean;
}) {
  const [state, setState] = useState<RenewalState>('checking');
  const [retry, setRetry] = useState(0);
  const requestInFlight = useRef(false);

  useEffect(() => {
    let cancelled = false;
    if (paymentBusy) return;

    setState('checking');

    void invoiceService.getRenewalStatus(token)
      .then(result => {
        if (cancelled) return;
        setState(result.status !== 'EXPIRED'
          ? 'unavailable'
          : result.requested ? 'requested' : 'ready');
      })
      .catch(() => {
        if (!cancelled) setState('failed');
      });

    return () => { cancelled = true; };
  }, [token, retry, paymentBusy]);

  async function requestNewInvoice() {
    if (paymentBusy || state !== 'ready' || requestInFlight.current) return;
    requestInFlight.current = true;
    setState('sending');

    try {
      // A successful response means the server accepted the renewal request,
      // not that a replacement invoice has already been emailed.
      await invoiceService.requestRenewal(token);
      setState('requested');
    } catch {
      setState('failed');
    } finally {
      requestInFlight.current = false;
    }
  }

  const unavailable = state === 'unavailable';
  const requested = state === 'requested';

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#D5D9E0]/65 px-4 py-10 sm:px-6">
      <section className="w-full max-w-lg rounded-md border border-slate-300 bg-white p-7 text-center shadow-card sm:p-10">
        <div className="flex justify-center border-b border-slate-200 pb-6">
          <BrandLogo />
        </div>

        <div className="mx-auto mt-7 flex h-16 w-16 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-700">
          {requested ? <CheckCircle2 className="h-8 w-8" aria-hidden="true" /> : <Clock className="h-8 w-8" aria-hidden="true" />}
        </div>

        <h1 className="mt-5 font-display text-2xl font-bold text-navy-900">
          {unavailable ? 'Invoice link unavailable' : 'Your payment link has expired'}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {unavailable
            ? 'This link cannot be renewed online. Please reload to check its status or contact support.'
            : 'The payment deadline for this invoice has passed. If you need a new invoice link, send a request to our support team below.'}
        </p>

        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          If you have already attempted payment, our team will check its status before issuing another link.
        </p>

        <div className="mt-6" aria-live="polite">
          {paymentBusy || state === 'checking' ? (
            <p role="status" className="flex items-center justify-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking invoice status...
            </p>
          ) : requested ? (
            <div role="status" className="rounded-sm border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <p className="font-semibold">Invoice request received</p>
              <p className="mt-1">Our team will review your request and send a replacement link to your registered email if appropriate.</p>
            </div>
          ) : state === 'failed' ? (
            <div role="alert" className="space-y-3">
              <p className="text-sm text-red-700">We could not confirm your request. Please check the status again.</p>
              <button type="button" onClick={() => setRetry(value => value + 1)}
                className="w-full rounded-sm border border-slate-300 px-4 py-3 text-sm font-semibold text-navy-900">
                Check request status
              </button>
            </div>
          ) : unavailable ? (
            <button type="button" onClick={() => window.location.reload()}
              className="w-full rounded-sm border border-slate-300 px-4 py-3 text-sm font-semibold text-navy-900">
              Reload invoice
            </button>
          ) : (
            <button type="button" onClick={requestNewInvoice} disabled={state === 'sending'}
              className="flex w-full items-center justify-center gap-2 rounded-sm bg-navy-900 px-4 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
              {state === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              {state === 'sending' ? 'Sending request...' : 'Request New Invoice'}
            </button>
          )}
        </div>

        <footer className="mt-7 flex items-center justify-center gap-2 border-t border-slate-200 pt-5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-corporate-blue" aria-hidden="true" />
          Secure billing · Customer assistance
        </footer>
      </section>
    </main>
  );
}

// ==================== COMPONENT ====================

export const InvoicePage: React.FC = () => {
  const { token } = useParams<{ token: string }>();

  const [invoice, setInvoice] =
    useState<PublicInvoice | null>(null);

  const [loading, setLoading] = useState(true);
  const [expiredToken, setExpiredToken] = useState<string | null>(null);

  // Use server time as the starting point, then a monotonic clock.
  // Reloading the page cannot restart the original validity duration.
  const deadlineRef = useRef<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const updateInvoice = useCallback((value: PublicInvoice) => {
    // Use the earliest deadline; a due date must never extend token validity.
    const tokenExpiry = Date.parse(value.publicTokenExpiresAt ?? value.expiresAt ?? '');
    const effectiveExpiry = Date.parse(value.expiresAt ?? value.publicTokenExpiresAt ?? '');
    const dueDate = value.dueDate == null ? Infinity : Date.parse(value.dueDate);
    const expiresAt = Math.min(tokenExpiry, effectiveExpiry, dueDate);
    const serverTime = Date.parse(value.serverTime ?? '');
    const remainingMs = !value.publicTokenRevokedAt && !value.paymentExpired &&
      Number.isFinite(expiresAt) && Number.isFinite(serverTime)
      ? Math.max(0, expiresAt - serverTime)
      : 0;

    // Missing/invalid expiry information fails closed for payment.
    deadlineRef.current = performance.now() + remainingMs;
    setRemainingSeconds(Math.ceil(remainingMs / 1000));
    setInvoice(value);
  }, []);

  function deadlinePassed() {
    return deadlineRef.current === null || performance.now() >= deadlineRef.current;
  }

  useEffect(() => {
    if (!invoice || !['SENT', 'PROCESSING'].includes(invoice.status)) return;
    const tick = () => {
      const deadline = deadlineRef.current;
      setRemainingSeconds(deadline === null ? 0 : Math.max(0, Math.ceil((deadline - performance.now()) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [invoice]);

  const [error, setError] =
    useState<string | null>(null);

  const [paymentError, setPaymentError] =
    useState<string | null>(null);

  const [paymentState, setPaymentState] =
    useState<PaymentUiState>('idle');

  const [paymentBusy, setPaymentBusy] =
    useState(false);

  const busyRef = useRef(false);

  const captureRequestRef = useRef<{
    token: string;
    method: 'card' | 'wallet';
    promise: Promise<PayPalCaptureResult>;
  } | null>(null);

  // ==================== LOAD INVOICE ====================

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setExpiredToken(null);
    setInvoice(null);
    deadlineRef.current = null;
    setRemainingSeconds(null);
    setError(null);
    setPaymentError(null);
    setPaymentState('idle');
    setPaymentBusy(false);
    busyRef.current = false;

    async function loadInvoice() {
      try {
        if (!token) {
          throw new Error('Invalid invoice link.');
        }

        const result =
          await invoiceService.getPublic(token);

        if (cancelled) return;

        updateInvoice(result);

        if (result.status === 'PAID') {
          setPaymentState('completed');
          return;
        }

        const params = new URLSearchParams(
          window.location.search
        );

        const cardPaymentResult = params.get('cardPayment');

        const paymentResult = params.get('payment');

        // ==================== CANCELLED CHECKOUT ====================

        if (paymentResult === 'cancelled' || cardPaymentResult === 'cancelled') {
          setPaymentState('cancelled');
          return;
        }

        // ==================== AUTOMATIC CAPTURE ====================

        if (
          (
            paymentResult === 'approved' ||
            cardPaymentResult === 'returned'
          ) &&
          result.status === 'PROCESSING' &&
          result.paymentAvailable &&
          !deadlinePassed()
        ) {
          setPaymentState('verifying');
          setPaymentBusy(true);
          busyRef.current = true;

          try {
            const method =
              cardPaymentResult === 'returned'
                ? 'card'
                : 'wallet';

            if (
              !captureRequestRef.current ||
              captureRequestRef.current.token !== token ||
              captureRequestRef.current.method !== method
            ) {
              captureRequestRef.current = {
                token,
                method,
                promise:
                  method === 'card'
                    ? invoiceService.captureCardPayment(token)
                    : invoiceService.capturePayPalPayment(token),
              };
            }

            const request = captureRequestRef.current;

            const capture = await request.promise.finally(() => {
              if (captureRequestRef.current === request) {
                captureRequestRef.current = null;
              }
            });

            const refreshed =
              await invoiceService.getPublic(token);

            if (cancelled) return;

            updateInvoice(refreshed);

            if (refreshed.status === 'PAID') {
              setPaymentState('completed');
            } else if (
              capture.invoiceStatus === 'PROCESSING'
            ) {
              setPaymentState('pending');
            } else {
              setPaymentState('failed');

              setPaymentError(
                'Payment could not be confirmed. Please verify again.'
              );
            }
          } catch (err) {
            if (cancelled) return;

            setPaymentState('failed');
            setPaymentError(getErrorMessage(err));

            try {
              const refreshed =
                await invoiceService.getPublic(token);

              if (!cancelled) {
                updateInvoice(refreshed);

                if (refreshed.status === 'PAID') {
                  setPaymentState('completed');
                  setPaymentError(null);
                }
              }
            } catch {
              // Preserve the existing invoice.
            }
          } finally {
            if (!cancelled) {
              setPaymentBusy(false);
              busyRef.current = false;
            }
          }
        } else if (result.status === 'PROCESSING') {
          setPaymentState('pending');
        }
      } catch {
        // The public invoice endpoint may reject expired tokens.
        // Confirm expiry through a minimal, non-payment status endpoint.
        if (token && !cancelled) {
          try {
            const renewal = await invoiceService.getRenewalStatus(token);
            if (cancelled) return;
            if (renewal.status === 'EXPIRED') {
              setExpiredToken(token);
              return;
            }
          } catch {
            // Invalid tokens and network errors must not imply renewal eligibility.
          }
        }
        if (!cancelled) {
          setError(
            'This invoice is unavailable, invalid or expired. Contact support if you need a new link.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadInvoice();

    return () => {
      cancelled = true;
    };
  }, [token, updateInvoice]);

  // ==================== START OR RESUME PAYPAL ====================

  async function startPayPalPayment() {
    if (
      !token ||
      !invoice ||
      busyRef.current ||
      !invoice.paymentAvailable ||
      deadlinePassed() ||
      !['SENT', 'PROCESSING'].includes(invoice.status)
    ) {
      return;
    }

    busyRef.current = true;

    setPaymentBusy(true);
    setPaymentError(null);
    setPaymentState('creating');

    try {
      const checkout =
        await invoiceService.createPayPalCheckout(token);

      if (deadlinePassed()) {
        setPaymentState('idle');
        setPaymentError('Payment link expired. Contact support for a new link.');
        return;
      }

      // Reconcile an already approved order.

      if (checkout.requiresCapture) {
        setPaymentState('verifying');

        const capture =
          await invoiceService.capturePayPalPayment(token);

        const refreshed =
          await invoiceService.getPublic(token);

        updateInvoice(refreshed);

        if (refreshed.status === 'PAID') {
          setPaymentState('completed');
        } else if (
          capture.invoiceStatus === 'PROCESSING'
        ) {
          setPaymentState('pending');
        } else {
          setPaymentState('failed');

          setPaymentError(
            'Unable to confirm payment status.'
          );
        }

        return;
      }

      const safeUrl = getSafePayPalUrl(
        checkout.approvalUrl
      );

      if (!safeUrl) {
        throw new Error(
          'A valid PayPal Sandbox checkout URL was not returned.'
        );
      }

      // Avoid exposing the invoice token as referrer.

      const link = document.createElement('a');

      link.href = safeUrl;
      link.rel = 'noreferrer noopener';
      link.referrerPolicy = 'no-referrer';

      document.body.appendChild(link);
      link.click();
      link.remove();

    } catch (err) {
      setPaymentState('failed');
      setPaymentError(getErrorMessage(err));

      try {
        const refreshed =
          await invoiceService.getPublic(token);

        updateInvoice(refreshed);

        if (refreshed.status === 'PAID') {
          setPaymentState('completed');
          setPaymentError(null);
        }
      } catch {
        // Preserve the original invoice and error.
      }
    } finally {
      busyRef.current = false;
      setPaymentBusy(false);
    }
  }

  // ==================== VERIFY PAYMENT ====================

  async function verifyPayment() {
    if (
      !token ||
      !invoice ||
      invoice.status !== 'PROCESSING' ||
      !invoice.paymentAvailable ||
      deadlinePassed() ||
      busyRef.current
    ) {
      return;
    }

    busyRef.current = true;

    setPaymentBusy(true);
    setPaymentState('verifying');
    setPaymentError(null);

    try {
      const capture =
        await invoiceService.capturePayPalPayment(token);

      const refreshed =
        await invoiceService.getPublic(token);

      updateInvoice(refreshed);

      if (refreshed.status === 'PAID') {
        setPaymentState('completed');
      } else if (
        capture.invoiceStatus === 'PROCESSING'
      ) {
        setPaymentState('pending');
      } else {
        setPaymentState('failed');

        setPaymentError(
          'Payment has not been confirmed.'
        );
      }
    } catch (err) {
      setPaymentState('failed');
      setPaymentError(getErrorMessage(err));

      try {
        const refreshed =
          await invoiceService.getPublic(token);

        updateInvoice(refreshed);

        if (refreshed.status === 'PAID') {
          setPaymentState('completed');
          setPaymentError(null);
        }
      } catch {
        // Keep the existing invoice visible.
      }
    } finally {
      busyRef.current = false;
      setPaymentBusy(false);
    }
  }


  // ==================== PROCESS CARD PAYMENT ====================

  async function runCardPayment(

    action: () => Promise<PayPalCaptureResult>

  ) {

    if (
      !token ||
      !invoice ||
      busyRef.current ||
      !invoice.paymentAvailable ||
      deadlinePassed() ||
      !['SENT', 'PROCESSING'].includes(invoice.status)
    ) {

      return;

    }

    busyRef.current = true;

    setPaymentBusy(true);

    setPaymentState('verifying');

    setPaymentError(null);

    try {

      const capture = await action();

      const refreshed =
        await invoiceService.getPublic(token);

      updateInvoice(refreshed);

      if (refreshed.status === 'PAID') {

        setPaymentState('completed');

        toast.success(
          'Payment completed successfully.'
        );

      } else if (

        capture.invoiceStatus === 'PROCESSING'

      ) {

        setPaymentState('pending');

      } else {

        setPaymentState('failed');

        setPaymentError(
          'Card payment could not be confirmed.'
        );

      }

    } catch (err) {

      setPaymentState('failed');

      setPaymentError(
        getErrorMessage(err)
      );

      try {

        const refreshed =
          await invoiceService.getPublic(token);

        updateInvoice(refreshed);

        if (refreshed.status === 'PAID') {

          setPaymentState('completed');

          setPaymentError(null);

        }

      } catch {

        // Preserve the existing invoice.

      }

    } finally {

      busyRef.current = false;

      setPaymentBusy(false);

    }

  }


  // ==================== LOADING ====================

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#D5D9E0]/65">

        <Loader2 className="h-8 w-8 animate-spin text-navy-900" />

        <p className="text-sm font-semibold text-navy-900">
          {paymentState === 'verifying'
            ? 'Verifying your PayPal payment...'
            : 'Loading your invoice...'}
        </p>

        {paymentState === 'verifying' && (
          <p className="text-sm text-slate-500">
            Please do not close this page.
          </p>
        )}

      </div>
    );
  }

  // ==================== EXPIRED LINK ====================

  if (token && (expiredToken === token ||
    (invoice && ['SENT', 'PROCESSING'].includes(invoice.status) && remainingSeconds === 0))) {
    return <ExpiredInvoicePage key={token} token={token} paymentBusy={paymentBusy} />;
  }

  // ==================== ERROR ====================

  if (error || !invoice) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#D5D9E0]/65 p-6">

        <div className="space-y-4 border border-red-200 bg-white p-8 text-sm font-medium text-red-700 shadow-card">

          <p>
            {error ?? 'Invoice not found.'}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="border border-slate-300 px-4 py-2 text-sm"
          >
            Retry
          </button>

        </div>

      </div>
    );
  }

  // ==================== FORMATTING ====================

  function money(amount: string | number) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: invoice!.currency,
      currencyDisplay: 'code',
    }).format(Number(amount));
  }

  function decimalAmount(amount: string | number) {
    return Number(amount).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  const isPaid = invoice.status === 'PAID';

  const awaitingPayment = ['SENT', 'PROCESSING'].includes(invoice.status);
  const paymentExpired = awaitingPayment && remainingSeconds === 0;
  const canPay = invoice.paymentAvailable && awaitingPayment &&
    remainingSeconds !== null && remainingSeconds > 0;

  const customer = invoice.customer ?? invoice.supportSession?.customer;
  const customerName = customer?.name ?? 'Customer';
  const customerNumber = customer?.customerNumber ?? 'Not recorded';
  const category = invoice.supportSession?.category ??
    (invoice.source === 'DIRECT_CALL' ? 'Direct telephone support' : 'Not recorded');
  const diagnosis = invoice.serviceDiagnosis ?? invoice.supportSession?.diagnosis ?? 'Not recorded';
  const deadlineCandidates = [invoice.expiresAt, invoice.publicTokenExpiresAt, invoice.dueDate]
    .filter((value): value is string => typeof value === 'string')
    .map(value => Date.parse(value));
  const effectiveDeadline = deadlineCandidates.length && deadlineCandidates.every(Number.isFinite)
    ? new Date(Math.min(...deadlineCandidates))
    : null;
  const seconds = remainingSeconds ?? 0;
  const countdown = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map(part => String(part).padStart(2, '0')).join(':');

  const billingCountry =
    invoice.billingCountry === 'US'
      ? 'United States'
      : invoice.billingCountry === 'CA'
        ? 'Canada'
        : 'Not recorded';

  const statusMeta = paymentExpired ? {
    stage: 2 as const,
    terminalLabel: 'Paid',
    pillLabel: 'Payment Link Expired',
    pillClass: 'border-red-200 bg-red-50 text-red-700',
    summary: invoice.status === 'PROCESSING'
      ? 'The payment deadline has passed. If you already attempted payment, contact support to confirm its status before paying again.'
      : 'The payment deadline has passed. Contact support for a new payment link.',
  } : getStatusMeta(invoice.status, canPay);

  const issuedDate =
    new Date(invoice.sentAt ?? invoice.createdAt).toLocaleDateString(
      'en-GB',
      {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }
    );

  const shortDate =
    new Date(invoice.sentAt ?? invoice.createdAt).toLocaleDateString(
      'en-GB'
    );

  const stepItems = [
    { num: 1, label: 'Draft' },
    { num: 2, label: 'Sent' },
    { num: 3, label: statusMeta.terminalLabel },
  ] as const;

  const renderStatusIcon = () => {
    switch (invoice.status) {
      case 'PAID':
        return (
          <CheckCircle2
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          />
        );

      case 'CANCELLED':
      case 'REFUNDED':
        return (
          <Ban
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          />
        );

      case 'DRAFT':
        return (
          <AlertCircle
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          />
        );

      default:
        return (
          <Clock
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          />
        );
    }
  };

  if (isPaid) {
    const paidDate = invoice.paidAt
      ? new Date(invoice.paidAt).toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: '2-digit',
          hour: 'numeric',
          minute: '2-digit',
        })
      : issuedDate;

    return (
      <div className="invoice-page-shell min-h-screen bg-[#F3F6FA] px-4 py-8 sm:px-6 lg:px-10 print:bg-white print:p-0">
        <main className="invoice-print-document mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_70px_-32px_rgba(11,27,53,0.32)] print:max-w-none print:rounded-none print:border-0 print:shadow-none">
          <header className="flex flex-wrap items-start justify-between gap-6 bg-[#123B70] px-7 py-7 text-white sm:px-10">
            <div className="space-y-4">
              <BrandLogo variant="light" compact />
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-100">Payment receipt</p>
              <h1 className="max-w-xl break-all font-mono text-base font-bold sm:text-lg">{invoice.invoiceNumber}</h1>
            </div>
            <div className="min-w-[150px] rounded-xl border border-white/20 bg-white/10 px-5 py-4 text-right">
              <p className="text-xs text-blue-100">Amount received</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">{money(invoice.totalAmount)}</p>
            </div>
          </header>

          <section className="border-b border-emerald-200 bg-emerald-50 px-7 py-5 text-emerald-900 sm:px-10">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold">Payment completed successfully</h2>
                <p className="mt-1 text-sm">Thank you for choosing Lin &amp; S Corporation.</p>
              </div>
            </div>
          </section>

          <div className="space-y-8 px-7 py-7 sm:px-10 sm:py-9">
            <section className="grid gap-6 sm:grid-cols-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Customer</p>
                <p className="mt-2 text-lg font-bold text-[#172B4D]">{customerName}</p>
                {customer?.email && <p className="mt-1 break-all text-sm text-slate-600">{customer.email}</p>}
                {customer?.phone && <p className="mt-1 text-sm text-slate-600">{customer.phone}</p>}
                <p className="mt-1 text-sm text-slate-600">Customer ID: {customerNumber}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Payment details</p>
                <p className="mt-2 text-sm font-semibold text-[#172B4D]">{siteConfig.companyName}</p>
                <p className="mt-1 text-sm text-slate-600">{category}</p>
                <p className="mt-1 text-sm text-slate-600">Paid {paidDate}</p>
                <p className="mt-1 text-sm text-slate-600">Billing country: {billingCountry}</p>
                <p className="mt-1 text-sm text-slate-600">Payment method: PayPal</p>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Receipt reference</p>
                  <p className="mt-1 break-all font-mono text-sm font-semibold text-[#172B4D]">{invoice.invoiceNumber}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Status</p>
                  <p className="mt-1 inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">Paid</p>
                </div>
              </div>
            </section>

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500">
              <span>{siteConfig.contact.email}</span>
              <span>Please retain this receipt for your records.</span>
            </footer>
          </div>
        </main>

        <div className="print:hidden mx-auto mt-5 flex max-w-4xl justify-end">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#123B70] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0B2F5C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download Receipt
          </button>
        </div>
      </div>
    );
  }

  // ==================== INTERFACE ====================

  return (
    <div className="invoice-page-shell min-h-screen bg-slate-100 px-4 py-8 sm:px-6 lg:px-10 print:bg-white print:p-0">

      <div className={cn('invoice-page-grid mx-auto grid w-full max-w-[1600px] gap-7 print:block', !isPaid && 'xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start')}>

        {/* LEFT COLUMN */}

        <div className="invoice-page-content space-y-5 print:space-y-0">

          {/* INVOICE LIFECYCLE */}

          <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-300 bg-[#ECEFF4] px-3 py-2 shadow-subtle print:hidden">

            <nav
              aria-label="Invoice lifecycle stages"
              className="flex flex-wrap items-center gap-1 sm:gap-2"
            >
              {stepItems.map((step, idx) => {
                const isCurrent =
                  statusMeta.stage === step.num;

                const isComplete =
                  statusMeta.stage > step.num;

                return (
                  <React.Fragment key={step.label}>

                    <div
                      className={cn(
                        'inline-flex items-center gap-2 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors',
                        isCurrent
                          ? 'bg-white font-semibold text-navy-900 shadow-sm'
                          : isComplete
                            ? 'text-navy-900'
                            : 'text-slate-500'
                      )}
                    >

                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex h-3.5 w-3.5 items-center justify-center rounded-full border',
                          isCurrent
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
                              isCurrent
                                ? 'bg-emerald-600'
                                : 'bg-slate-400'
                            )}
                          />
                        )}
                      </span>

                      <span>{step.label}</span>

                    </div>

                    {idx < stepItems.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="select-none text-xs text-slate-400"
                      >
                        /
                      </span>
                    )}

                  </React.Fragment>
                );
              })}
            </nav>

            {isPaid && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#123B70] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0B2F5C]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download Invoice
              </button>
            )}

          </div>

          {isPaid && (
            <section className="print:hidden flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold">Payment completed successfully</h2>
                <p className="mt-1 text-sm">Thank you for choosing Lin &amp; S Corporation.</p>
              </div>
            </section>
          )}

          {/* FORMAL INVOICE DOCUMENT */}

          <main className="invoice-print-document relative overflow-hidden rounded-[28px] border border-slate-200 bg-white p-7 shadow-[0_24px_70px_-32px_rgba(11,27,53,0.32)] sm:p-10 lg:p-14 print:rounded-none print:border-0 print:p-0 print:shadow-none">

            <header className="-mx-7 -mt-7 mb-7 flex flex-col justify-between gap-5 bg-[#123B70] px-7 py-6 text-white sm:-mx-10 sm:-mt-10 sm:px-10 lg:-mx-14 lg:-mt-14 lg:px-14 print:mx-0 print:mt-0 print:mb-3 print:px-4 print:py-3">
              <div className="flex flex-wrap items-center justify-between gap-5">
                <div className="space-y-3">
                  <BrandLogo variant="light" compact />
                  <p className="font-display text-3xl font-extrabold uppercase tracking-[0.16em] text-white sm:text-4xl print:text-sm">Invoice</p>
                </div>
                <div className="max-w-[65%] text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-100">Invoice number</p>
                  <h1 className="mt-1 break-all font-mono text-sm font-bold leading-snug text-white sm:text-base print:text-[10px]">{invoice.invoiceNumber}</h1>
                  <div className="mt-2 flex flex-wrap justify-end gap-x-4 gap-y-1 text-xs text-blue-100 print:mt-1 print:text-[8px]">
                    <span>{issuedDate}</span>
                    <span>{invoice.currency}</span>
                    <span className={isPaid ? 'font-bold text-emerald-200' : 'font-semibold text-white'}>{statusMeta.pillLabel}</span>
                  </div>
                  {isPaid && invoice.paidAt && <p className="mt-1 text-[10px] text-emerald-200 print:text-[8px]">Paid {new Date(invoice.paidAt).toLocaleDateString('en-GB')}</p>}
                </div>
              </div>
            </header>

            <div className="grid gap-6 border-b border-slate-200 pb-6 sm:grid-cols-2 print:gap-4 print:pb-3">
              <section className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-800 print:text-[8px]">Bill to</p>
                <h2 className="mt-2 font-display text-xl font-bold text-[#172B4D] print:mt-1 print:text-sm">{customerName}</h2>
                {customer?.email && <p className="mt-1 break-all text-sm text-slate-600 print:text-[9px]">{customer.email}</p>}
                {customer?.phone && <p className="mt-1 text-sm text-slate-600 print:text-[9px]">{customer.phone}</p>}
                <p className="mt-1 text-sm text-slate-600 print:text-[9px]">Customer ID: <span className="font-semibold text-slate-800">{customerNumber}</span></p>
                <p className="mt-1 text-sm text-slate-600 print:text-[9px]">Billing country: {billingCountry}</p>
                <p className="mt-1 text-sm text-slate-600 print:text-[9px]">Service: {category}</p>
              </section>
              <section className="min-w-0 sm:text-right">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-800 print:text-[8px]">From</p>
                <h2 className="mt-2 font-display text-lg font-bold text-[#172B4D] print:mt-1 print:text-sm">{siteConfig.companyName}</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 print:text-[9px]">{siteConfig.contact.addressLine1}</p>
                <p className="text-sm leading-relaxed text-slate-600 print:text-[9px]">{siteConfig.contact.addressLine2}</p>
                <p className="break-all text-sm text-slate-600 print:text-[9px]">{siteConfig.contact.email}</p>
                <p className="mt-1 text-xs text-slate-500 print:text-[8px]">Tax / Registry ID: Pending Sign-Off</p>
              </section>
            </div>

            {/* TECHNICAL DIAGNOSIS */}

            <section className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 print:mt-3 print:rounded-lg print:p-2">

              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                Technical Diagnosis
              </p>

              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700 sm:text-base print:mt-1 print:text-[9px] print:leading-3">
                {diagnosis}
              </p>

            </section>

            {/* INVOICE ITEMS */}

            <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 print:mt-3 print:rounded-md">

              <table className="min-w-full border-collapse text-sm print:text-[9px]">

                <thead>

                  <tr className="border-b border-blue-900 bg-[#164A85] text-white">
                    <th className="px-3 py-2 text-left font-bold print:py-1">Description</th>
                    <th className="px-3 py-2 text-center font-bold print:py-1">Qty</th>
                    <th className="px-3 py-2 text-right font-bold print:py-1">Price ({invoice.currency})</th>
                    <th className="px-3 py-2 text-right font-bold print:py-1">Total ({invoice.currency})</th>

                  </tr>

                </thead>

                <tbody className="divide-y divide-slate-200 tabular-nums">

                  {invoice.items.map((item, index) => (
                    <tr
                      key={index}
                      className="bg-white text-slate-800 even:bg-slate-50/80"
                    >

                      <td className="px-3 py-4 font-semibold text-navy-900 print:py-1.5">
                        {item.description}
                      </td>

                      <td className="whitespace-nowrap px-3 py-4 text-center font-medium print:py-1.5">
                        {item.quantity}
                      </td>

                      <td className="px-3 py-4 text-right print:py-1.5">
                        {decimalAmount(item.unitPrice)}
                      </td>

                      <td className="px-3 py-4 text-right font-semibold print:py-1.5">
                        {decimalAmount(item.amount)}
                      </td>

                    </tr>
                  ))}

                  <tr>

                    <td colSpan={2} />

                    <td className="px-3 py-2 text-right font-medium text-slate-600 print:py-1">
                      Subtotal
                    </td>

                    <td className="px-3 py-2 text-right font-medium text-navy-900 print:py-1">
                      {money(invoice.subtotal)}
                    </td>

                  </tr>

                  <tr>

                    <td colSpan={2} />

                    <td className="px-3 py-2 text-right font-medium text-slate-600 print:py-1">
                      Tax
                    </td>

                    <td className="px-3 py-2 text-right font-medium text-navy-900 print:py-1">
                      {money(invoice.taxAmount)}
                    </td>

                  </tr>

                  <tr>

                    <td colSpan={2} />

                    <td className="px-3 py-2 text-right font-medium text-slate-600 print:py-1">
                      Discount
                    </td>

                    <td className="px-3 py-2 text-right font-medium text-navy-900 print:py-1">
                      −{money(invoice.discount)}
                    </td>

                  </tr>

                  <tr className="border-y border-blue-200 bg-[#EAF2FC] text-navy-900">

                    <td colSpan={2} />

                    <td className="px-3 py-4 text-right font-bold print:py-1.5">
                      {isPaid
                        ? 'Total Paid'
                        : 'Total Payable'}
                    </td>

                    <td className="px-3 py-4 text-right font-display text-base font-bold print:py-1.5 print:text-[10px]">
                      {money(invoice.totalAmount)}
                    </td>

                  </tr>

                </tbody>

              </table>

            </div>

            {/* ADDITIONAL NOTES */}

            {invoice.notes && (
              <section className="mt-7 border-t border-slate-200 pt-4 print:mt-3 print:pt-2">

                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Additional Notes
                </p>

                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 sm:text-sm print:mt-1 print:text-[9px] print:leading-3">
                  {invoice.notes}
                </p>

              </section>
            )}

            {/* FOOTER */}

            <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500 print:mt-3 print:gap-2 print:pt-2 print:text-[8px]">

              <span className="inline-flex items-center gap-2 font-semibold text-navy-900">

                <ShieldCheck className="h-4 w-4 text-corporate-blue" />

                Totals calculated authoritatively by backend services.

              </span>

              <span className="inline-flex items-center gap-1.5">

                <Receipt className="h-4 w-4 text-slate-400" />

                {isPaid ? 'Please retain this invoice for your records.' : 'Thank you for choosing Lin & S Corporation.'}

              </span>

            </footer>

          </main>

        </div>

        {/* RIGHT COLUMN */}

        <aside className={cn('space-y-5 xl:sticky xl:top-6 print:hidden', isPaid && 'hidden')}>

          {/* INVOICE SUMMARY */}

          <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-[0_18px_50px_-30px_rgba(11,27,53,0.35)] backdrop-blur">

            <p className="text-xs font-medium text-slate-600">
              {isPaid ? 'Total paid' : 'Total value'}
            </p>

            <p className="mt-0.5 font-display text-3xl font-bold tracking-tight text-navy-900 tabular-nums">
              {money(invoice.totalAmount)}
            </p>

            <dl className="mt-5 space-y-3 text-xs">

              <div>

                <dt className="text-slate-600">
                  Created
                </dt>

                <dd className="mt-0.5 font-bold text-navy-900">
                  {shortDate}
                </dd>

              </div>

              <div>

                <dt className="text-slate-600">
                  Contact
                </dt>

                <dd className="mt-0.5 font-semibold text-[#1D4ED8]">
                  {customerName}
                </dd>

              </div>

              <div>

                <dt className="text-slate-600">
                  Billing Country
                </dt>

                <dd className="mt-0.5 font-semibold text-navy-900">
                  {billingCountry}
                </dd>

              </div>

              <div>

                <dt className="text-slate-600">
                  Currency
                </dt>

                <dd className="mt-0.5 font-semibold text-navy-900">
                  {invoice.currency}
                </dd>

              </div>

            </dl>

          </div>

          {/* PAYPAL PAYMENT PANEL */}

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_18px_50px_-30px_rgba(11,27,53,0.35)]">

            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-navy-900">
                Secure Payment
              </h2>
              <PayPalBrandLogo />
            </div>

            <div
              role="status"
              aria-live="polite"
              className={cn(
                'mt-4 flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-xs font-bold',
                statusMeta.pillClass
              )}
            >

              {renderStatusIcon()}

              <span>{statusMeta.pillLabel}</span>

            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-700">
              {statusMeta.summary}
            </p>

            {awaitingPayment && (
              <div className={cn(
                'mt-4 rounded-sm border p-3 text-center',
                paymentExpired ? 'border-red-200 bg-red-50 text-red-700' : 'border-amber-200 bg-amber-50 text-amber-900'
              )}>
                <p className="flex items-center justify-center gap-2 text-xs font-semibold">
                  <Clock className="h-4 w-4" />
                  {paymentExpired ? 'Payment link expired' : 'Payment link expires in'}
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums" aria-label="Remaining hours, minutes and seconds">
                  {countdown}
                </p>
                <p className="text-[10px]">Hours : Minutes : Seconds</p>
                {effectiveDeadline && (
                  <p className="mt-1 text-[11px]">
                    Deadline: {effectiveDeadline.toLocaleString()}
                  </p>
                )}
              </div>
            )}

            <div className="mt-5 space-y-3 border-t border-slate-200 pt-4">

              {/* PAYMENT COMPLETED */}

              {isPaid ? (

                <div className="space-y-2 rounded-sm bg-emerald-50 p-4 text-center text-emerald-700">

                  <CheckCircle2 className="mx-auto h-7 w-7" />

                  <p className="text-sm font-bold">Payment completed successfully</p>

                  <p className="text-xs">Thank you for choosing Lin &amp; S Corporation.</p>

                  {invoice.paidAt && (
                    <p className="text-xs">
                      Paid on{' '}
                      {new Date(
                        invoice.paidAt
                      ).toLocaleDateString('en-GB')}
                    </p>
                  )}

                </div>

              ) : (

                <>

                  {/* CANCELLED CHECKOUT */}

                  {!paymentExpired && paymentState === 'cancelled' && (
                    <div className="border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      Checkout was cancelled. You can resume
                      the existing payment when you are ready.
                    </div>
                  )}

                  {/* PENDING PAYMENT */}

                  {!paymentExpired && paymentState === 'pending' && (
                    <div className="border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      Payment has not been confirmed yet.
                      Resume checkout or verify the existing
                      transaction.
                    </div>
                  )}

                  {/* PAYMENT ERROR */}

                  {paymentError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                    >

                      <AlertCircle className="h-4 w-4 shrink-0" />

                      <div>

                        <p className="font-semibold">
                          Payment could not be confirmed
                        </p>

                        <p className="mt-1">
                          {paymentError}
                        </p>

                      </div>

                    </div>
                  )}

                  {/* DYNAMIC PAYPAL CHECKOUT */}

                  {canPay ? (

                    <>

                      <button
                        type="button"
                        disabled={paymentBusy}
                        onClick={startPayPalPayment}
                        className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#FFC439] p-3.5 text-sm font-bold text-[#003087] transition-colors hover:bg-[#F2BA36] disabled:cursor-not-allowed disabled:opacity-60"
                      >

                        {paymentBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CreditCard className="h-4 w-4" />
                        )}

                        {paymentState === 'creating' && paymentBusy
                          ? 'Opening PayPal...'
                          : paymentState === 'verifying' && paymentBusy
                            ? 'Verifying Payment...'
                            : invoice.status === 'PROCESSING'
                              ? 'Resume PayPal Payment'
                              : `Pay ${money(invoice.totalAmount)} with PayPal`}

                      </button>


                      {/* ADVANCED CARD PAYMENT */}

                      {import.meta.env.VITE_PAYPAL_CARD_ENABLED === 'true' &&
                        token &&
                        invoice.billingCountry && (

                        <>

                          <div className="flex items-center gap-3 py-2">

                            <div className="h-px flex-1 bg-slate-200" />

                            <span className="text-[10px] font-semibold tracking-wider text-slate-500">

                              OR PAY BY CARD

                            </span>

                            <div className="h-px flex-1 bg-slate-200" />

                          </div>

                          <PayPalCardCheckout

                            key={token}

                            token={token}

                            amountLabel={
                              money(invoice.totalAmount)
                            }

                            currency={invoice.currency}

                            billingCountry={
                              invoice.billingCountry
                            }

                            disabled={paymentBusy}

                            processing={
                              invoice.status === 'PROCESSING'
                            }

                            runPayment={runCardPayment}

                          />

                        </>

                      )}


                      {/* MANUAL RECONCILIATION */}

                      {invoice.status === 'PROCESSING' && (
                        <button
                          type="button"
                          disabled={paymentBusy}
                          onClick={verifyPayment}
                          className="flex w-full items-center justify-center gap-2 rounded-sm border border-slate-300 p-3 text-xs font-semibold text-navy-900 disabled:opacity-50"
                        >

                          <RefreshCw
                            className={cn(
                              'h-4 w-4',
                              paymentBusy && 'animate-spin'
                            )}
                          />

                          Verify PayPal Wallet Payment

                        </button>
                      )}

                      <p className="text-center text-[11px] leading-relaxed text-slate-500">
                        Secure checkout through PayPal.
                        Currently operating in Sandbox test mode.
                      </p>

                    </>

                  ) : (

                    <button
                      type="button"
                      disabled
                      className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-sm bg-slate-200 p-3.5 text-xs font-semibold text-slate-600"
                    >

                      <CreditCard className="h-4 w-4" />

                      {paymentExpired ? 'Payment Link Expired' : 'Online Payment Unavailable'}

                    </button>

                  )}

                </>

              )}

            </div>

          </div>

        </aside>

      </div>

    </div>
  );
};
