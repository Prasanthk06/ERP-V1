
import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import { useParams } from 'react-router-dom';

import {
  Receipt,
  CreditCard,
  Printer,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

import { BrandLogo } from '@/components/common/BrandLogo';

import {
  invoiceService,
} from '@/services/invoice.service';

import type {
  PublicInvoice,
  PayPalCaptureResult,
} from '@/services/invoice.service';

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

// ==================== COMPONENT ====================

export const InvoicePage: React.FC = () => {

  const { token } = useParams<{ token: string }>();

  const [invoice, setInvoice] =
    useState<PublicInvoice | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [paymentError, setPaymentError] =
    useState<string | null>(null);

  const [paymentState, setPaymentState] =
    useState<PaymentUiState>('idle');

  const [paymentBusy, setPaymentBusy] =
    useState(false);

  const busyRef = useRef(false);

  // Prevent duplicate automatic capture calls,
  // including React Strict Mode effect re-runs.

  const captureRequestRef = useRef<{
    token: string;
    promise: Promise<PayPalCaptureResult>;
  } | null>(null);

  // ==================== LOAD INVOICE ====================

  useEffect(() => {

    let cancelled = false;

    setLoading(true);
    setInvoice(null);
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

        setInvoice(result);

        // The backend determines whether payment succeeded.

        if (result.status === 'PAID') {

          setPaymentState('completed');

          return;

        }

        const params = new URLSearchParams(
          window.location.search
        );

        const paymentResult =
          params.get('payment');

        // ==================== CANCELLED ====================

        if (paymentResult === 'cancelled') {

          setPaymentState('cancelled');

          return;

        }

        // ==================== AUTO CAPTURE ====================

        if (
          paymentResult === 'approved' &&
          result.status === 'PROCESSING' &&
          result.paymentAvailable
        ) {

          setPaymentState('verifying');

          setPaymentBusy(true);

          busyRef.current = true;

          try {

            if (
              !captureRequestRef.current ||
              captureRequestRef.current.token !== token
            ) {

              captureRequestRef.current = {

                token,

                promise:
                  invoiceService.capturePayPalPayment(
                    token
                  ),

              };

            }

            const capture =
              await captureRequestRef.current.promise;

            const refreshed =
              await invoiceService.getPublic(token);

            if (cancelled) return;

            setInvoice(refreshed);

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

            // A failed HTTP response does not prove
            // that the transaction was not captured.

            try {

              const refreshed =
                await invoiceService.getPublic(token);

              if (!cancelled) {

                setInvoice(refreshed);

                if (refreshed.status === 'PAID') {

                  setPaymentState('completed');

                  setPaymentError(null);

                }

              }

            } catch {

              // Keep the existing invoice visible.

            }

          } finally {

            if (!cancelled) {

              setPaymentBusy(false);

              busyRef.current = false;

            }

          }

        } else if (
          result.status === 'PROCESSING'
        ) {

          setPaymentState('pending');

        }

      } catch {

        if (!cancelled) {

          setError(
            'This invoice is unavailable or the link is invalid.'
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

  }, [token]);

  // ==================== START OR RESUME PAYPAL ====================

  async function startPayPalPayment() {

    if (
      !token ||
      !invoice ||
      busyRef.current ||
      !invoice.paymentAvailable ||
      invoice.status === 'PAID'
    ) {
      return;
    }

    busyRef.current = true;

    setPaymentBusy(true);

    setPaymentError(null);

    setPaymentState('creating');

    try {

      const checkout =
        await invoiceService.createPayPalCheckout(
          token
        );

      // Existing approved order:
      // verify and capture instead of creating
      // a second transaction.

      if (checkout.requiresCapture) {

        setPaymentState('verifying');

        const capture =
          await invoiceService.capturePayPalPayment(
            token
          );

        const refreshed =
          await invoiceService.getPublic(token);

        setInvoice(refreshed);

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

      // Avoid sending the private invoice URL
      // as the browser referrer.

      const link = document.createElement('a');

      link.href = safeUrl;

      link.rel = 'noreferrer noopener';

      link.referrerPolicy = 'no-referrer';

      link.click();

    } catch (err) {

      setPaymentState('failed');

      setPaymentError(getErrorMessage(err));

      // Refresh backend status before allowing
      // the next payment attempt.

      try {

        const refreshed =
          await invoiceService.getPublic(token);

        setInvoice(refreshed);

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

  // ==================== VERIFY EXISTING PAYMENT ====================

  async function verifyPayment() {

    if (
      !token ||
      !invoice ||
      invoice.status !== 'PROCESSING' ||
      !invoice.paymentAvailable ||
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
        await invoiceService.capturePayPalPayment(
          token
        );

      const refreshed =
        await invoiceService.getPublic(token);

      setInvoice(refreshed);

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

        setInvoice(refreshed);

        if (refreshed.status === 'PAID') {

          setPaymentState('completed');

          setPaymentError(null);

        }

      } catch {

        // Existing invoice remains visible.

      }

    } finally {

      busyRef.current = false;

      setPaymentBusy(false);

    }

  }

  // ==================== LOADING ====================

  if (loading) {

    return (

      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">

        <Loader2 className="h-8 w-8 animate-spin text-navy-900" />

        <p className="font-semibold text-navy-900">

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

  // ==================== ERROR ====================

  if (error || !invoice) {

    return (

      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">

        <div className="space-y-4 border border-red-200 bg-white p-8 text-red-700">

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

  // ==================== MONEY FORMAT ====================

  function money(amount: string | number) {

    return new Intl.NumberFormat(

      invoice!.currency === 'CAD'
        ? 'en-CA'
        : 'en-US',

      {
        style: 'currency',
        currency: invoice!.currency,
      }

    ).format(Number(amount));

  }

  const isPaid = invoice.status === 'PAID';

  const canPay =
    invoice.paymentAvailable &&
    ['SENT', 'PROCESSING'].includes(
      invoice.status
    );

  const billingCountry =
    invoice.billingCountry === 'US'
      ? 'United States'
      : invoice.billingCountry === 'CA'
        ? 'Canada'
        : 'Not recorded';

  // ==================== INTERFACE ====================

  return (

    <div className="min-h-screen bg-slate-100 px-4 py-10 print:bg-white print:p-0">

      <main className="mx-auto max-w-3xl border border-slate-200 bg-white p-6 shadow-card sm:p-10 print:border-0 print:shadow-none">

        {/* HEADER */}

        <div className="flex flex-wrap items-start justify-between gap-5">

          <div>

            <BrandLogo />

            <p className="mt-3 text-xs text-slate-500">

              Printer · Server · Wi-Fi Support

            </p>

          </div>

          <div className="text-right">

            <h1 className="font-display text-3xl font-bold text-navy-900">

              INVOICE

            </h1>

            <p className="mt-2 max-w-xs break-all text-xs text-slate-500">

              {invoice.invoiceNumber}

            </p>

            <p className={`mt-2 text-sm font-semibold ${
              isPaid
                ? 'text-emerald-700'
                : 'text-navy-900'
            }`}>

              {isPaid
                ? 'PAID'
                : invoice.status === 'SENT'
                  ? 'Awaiting Payment'
                  : invoice.status === 'PROCESSING'
                    ? 'Payment Processing'
                    : invoice.status}

            </p>

          </div>

        </div>

        {/* CUSTOMER DETAILS */}

        <div className="mt-8 grid grid-cols-1 gap-5 border-y border-slate-200 py-6 sm:grid-cols-2">

          <div>

            <p className="text-xs font-semibold uppercase text-slate-500">

              Billed To

            </p>

            <h2 className="mt-2 font-bold text-navy-900">

              {invoice.supportSession.customer.name}

            </h2>

            <p className="mt-1 text-sm text-slate-600">

              Customer ID:{' '}

              {invoice.supportSession.customer.customerNumber}

            </p>

            <p className="mt-1 text-sm text-slate-600">

              Billing Country: {billingCountry}

            </p>

          </div>

          <div className="sm:text-right">

            <p className="text-xs font-semibold uppercase text-slate-500">

              Invoice Date

            </p>

            <p className="mt-2 font-semibold">

              {new Date(
                invoice.createdAt
              ).toLocaleDateString('en-GB')}

            </p>

            <p className="mt-1 text-sm text-slate-500">

              Currency: {invoice.currency}

            </p>

            {isPaid && invoice.paidAt && (

              <p className="mt-1 text-sm text-emerald-700">

                Paid on:{' '}

                {new Date(
                  invoice.paidAt
                ).toLocaleDateString('en-GB')}

              </p>

            )}

          </div>

        </div>

        {/* TECHNICAL DIAGNOSIS */}

        <section className="mt-6 bg-slate-50 p-4">

          <p className="text-xs font-semibold uppercase text-slate-500">

            Technical Diagnosis

          </p>

          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">

            {invoice.supportSession.diagnosis}

          </p>

        </section>

        {/* INVOICE ITEMS */}

        <div className="mt-8 overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-navy-900 text-white">

              <tr>

                <th className="p-3">Description</th>

                <th className="p-3 text-right">Qty</th>

                <th className="p-3 text-right">Rate</th>

                <th className="p-3 text-right">Amount</th>

              </tr>

            </thead>

            <tbody>

              {invoice.items.map((item, index) => (

                <tr

                  key={index}

                  className="border-b border-slate-200"

                >

                  <td className="p-3">

                    {item.description}

                  </td>

                  <td className="p-3 text-right">

                    {item.quantity}

                  </td>

                  <td className="p-3 text-right">

                    {money(item.unitPrice)}

                  </td>

                  <td className="p-3 text-right font-medium">

                    {money(item.amount)}

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {/* TOTALS */}

        <div className="ml-auto mt-6 max-w-sm space-y-3 text-sm">

          <div className="flex justify-between">

            <span>Subtotal</span>

            <span>{money(invoice.subtotal)}</span>

          </div>

          <div className="flex justify-between">

            <span>Tax</span>

            <span>{money(invoice.taxAmount)}</span>

          </div>

          <div className="flex justify-between">

            <span>Discount</span>

            <span>−{money(invoice.discount)}</span>

          </div>

          <div className="flex items-center justify-between border-t-2 border-navy-900 pt-4 text-xl font-bold text-navy-900">

            <span>

              {isPaid ? 'Total Paid' : 'Total Payable'}

            </span>

            <span>

              {money(invoice.totalAmount)}

            </span>

          </div>

        </div>

        {/* ADDITIONAL NOTES */}

        {invoice.notes && (

          <section className="mt-8 border-t border-slate-200 pt-4">

            <p className="text-xs font-semibold uppercase text-slate-500">

              Additional Notes

            </p>

            <p className="mt-2 whitespace-pre-wrap text-sm">

              {invoice.notes}

            </p>

          </section>

        )}

        {/* PAYMENT SECTION */}

        <div className="mt-8 space-y-3">

          {/* SUCCESS */}

          {isPaid ? (

            <div className="space-y-2 border border-emerald-200 bg-emerald-50 p-5 text-center text-emerald-700">

              <CheckCircle2 className="mx-auto h-8 w-8" />

              <p className="text-lg font-bold">

                Payment Completed

              </p>

              <p className="text-sm">

                Your payment has been verified successfully.

              </p>

            </div>

          ) : (

            <div className="space-y-3 print:hidden">

              {/* CANCELLED */}

              {paymentState === 'cancelled' && (

                <div className="border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

                  Checkout was cancelled.

                  You can resume the existing payment
                  when you are ready.

                </div>

              )}

              {/* PENDING */}

              {paymentState === 'pending' && (

                <div className="border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

                  Payment has not been confirmed yet.

                  Resume checkout or verify the existing
                  transaction.

                </div>

              )}

              {/* PAYMENT ERROR */}

              {paymentError && (

                <div

                  role="alert"

                  className="flex items-start gap-2 border border-red-200 bg-red-50 p-4 text-sm text-red-700"

                >

                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />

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

              {/* PAYPAL BUTTON */}

              {canPay ? (

                <>

                  <button

                    type="button"

                    disabled={paymentBusy}

                    onClick={startPayPalPayment}

                    className="flex w-full items-center justify-center gap-3 rounded-md bg-[#FFC439] p-4 font-bold text-[#003087] transition hover:bg-[#F2BA36] disabled:cursor-not-allowed disabled:opacity-60"

                  >

                    {paymentBusy ? (

                      <Loader2 className="h-5 w-5 animate-spin" />

                    ) : (

                      <CreditCard className="h-5 w-5" />

                    )}

                    {paymentState === 'creating'
                      ? 'Opening PayPal...'
                      : paymentState === 'verifying'
                        ? 'Verifying Payment...'
                        : invoice.status === 'PROCESSING'
                          ? 'Resume PayPal Payment'
                          : `Pay ${money(invoice.totalAmount)} with PayPal`}

                  </button>

                  {invoice.status === 'PROCESSING' && (

                    <button

                      type="button"

                      disabled={paymentBusy}

                      onClick={verifyPayment}

                      className="flex w-full items-center justify-center gap-2 border border-slate-300 p-3 text-sm disabled:opacity-50"

                    >

                      <RefreshCw className={`h-4 w-4 ${
                        paymentBusy
                          ? 'animate-spin'
                          : ''
                      }`} />

                      Verify Payment Status

                    </button>

                  )}

                  <p className="text-center text-xs text-slate-500">

                    Secure checkout through PayPal.

                    Currently operating in Sandbox test mode.

                  </p>

                </>

              ) : (

                <div className="bg-slate-100 p-4 text-center text-sm font-semibold text-slate-600">

                  Online Payment Unavailable

                </div>

              )}

            </div>

          )}

          {/* PRINT */}

          <button

            type="button"

            onClick={() => window.print()}

            className="flex w-full items-center justify-center gap-2 border border-slate-300 p-3 text-sm print:hidden"

          >

            <Printer className="h-4 w-4" />

            Print / Save as PDF

          </button>

        </div>

        {/* FOOTER */}

        <footer className="mt-8 border-t border-slate-200 pt-5 text-center">

          <Receipt className="mx-auto mb-2 h-5 w-5 text-slate-400" />

          <p className="text-sm text-slate-500">

            Thank you for choosing Lin &amp; S Corporation.

          </p>

        </footer>

      </main>

    </div>

  );

};
