import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  Printer,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { siteConfig } from '@/config/site.config';
import { invoiceService } from '@/services/invoice.service';
import type { PublicInvoice } from '@/services/invoice.service';
import { cn } from '@/utils/cn';

function getStatusMeta(status: string, paymentAvailable: boolean) {
  switch (status) {
    case 'PAID':
      return {
        stage: 3 as const,
        terminalLabel: 'Paid',
        pillLabel: 'Payment Completed',
        pillClass: 'border-[#A7F3D0] bg-[#D1FAE5] text-[#065F46]',
        summary: 'Backend payment settlement has been confirmed for this technical invoice.',
      };
    case 'PROCESSING':
      return {
        stage: 2 as const,
        terminalLabel: 'Paid',
        pillLabel: 'Payment Processing',
        pillClass: 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]',
        summary: 'Payment authorization is currently being processed by the payment provider.',
      };
    case 'CANCELLED':
    case 'REFUNDED':
      return {
        stage: 3 as const,
        terminalLabel: status === 'REFUNDED' ? 'Refunded' : 'Cancelled',
        pillLabel: status === 'REFUNDED' ? 'Refunded' : 'Cancelled',
        pillClass: 'border-slate-300 bg-slate-100 text-slate-700',
        summary: `This invoice is marked as ${status.toLowerCase()}.`,
      };
    case 'DRAFT':
      return {
        stage: 1 as const,
        terminalLabel: 'Paid',
        pillLabel: 'Draft Invoice',
        pillClass: 'border-slate-300 bg-slate-100 text-slate-700',
        summary: 'Draft prepared by support engineering and pending publication.',
      };
    case 'SENT':
    default:
      return {
        stage: 2 as const,
        terminalLabel: 'Paid',
        pillLabel: paymentAvailable ? 'Awaiting Payment' : 'Payment Processing / Pending Setup',
        pillClass: 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]',
        summary: paymentAvailable
          ? 'Invoice published and ready for online settlement via PayPal.'
          : 'Invoice published following technical diagnosis. Online PayPal gateway integration is pending setup.',
      };
  }
}

export const InvoicePage: React.FC = () => {
  const { token } = useParams<{ token: string }>();

  const [invoice, setInvoice] = useState<PublicInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionsOpen, setActionsOpen] = useState(false);

  // ==================== FETCH INVOICE ====================

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setInvoice(null);
    setError(null);

    async function loadInvoice() {
      try {
        if (!token) {
          throw new Error('Invalid invoice link.');
        }
        const result = await invoiceService.getPublic(token);
        if (!cancelled) {
          setInvoice(result);
        }
      } catch {
        if (!cancelled) {
          setError('This invoice is unavailable or the link is invalid.');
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

  // ==================== LOADING ====================

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#D5D9E0]/65 text-sm font-medium text-navy-900">
        Loading your invoice...
      </div>
    );
  }

  // ==================== ERROR ====================

  if (error || !invoice) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#D5D9E0]/65 p-6">
        <div className="border border-red-200 bg-white p-8 text-sm font-medium text-red-700 shadow-card">
          {error ?? 'Invoice not found.'}
        </div>
      </div>
    );
  }

  function money(amount: string | number) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: invoice!.currency,
    }).format(Number(amount));
  }

  function decimalAmount(amount: string | number) {
    return Number(amount).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  // ==================== PAYMENT URL VALIDATION ====================

  let safePaymentUrl: string | null = null;

  if (invoice.status === 'SENT' && invoice.paymentAvailable && invoice.paymentUrl) {
    try {
      const url = new URL(invoice.paymentUrl);
      const trustedHost = [
        'paypal.com',
        'www.paypal.com',
        'sandbox.paypal.com',
        'www.sandbox.paypal.com',
      ].includes(url.hostname);

      if (url.protocol === 'https:' && trustedHost && !url.username && !url.password) {
        safePaymentUrl = url.toString();
      }
    } catch {
      safePaymentUrl = null;
    }
  }

  const statusMeta = getStatusMeta(invoice.status, Boolean(safePaymentUrl));
  const issuedDate = new Date(invoice.createdAt).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const shortDate = new Date(invoice.createdAt).toLocaleDateString('en-GB');

  const stepItems = [
    { num: 1, label: 'Draft' },
    { num: 2, label: 'Sent' },
    { num: 3, label: statusMeta.terminalLabel },
  ] as const;

  const handleCopyInvoiceNumber = async () => {
    setActionsOpen(false);
    try {
      await navigator.clipboard.writeText(invoice.invoiceNumber);
      toast.success(`Copied ${invoice.invoiceNumber}`);
    } catch {
      toast.info(`Invoice: ${invoice.invoiceNumber}`);
    }
  };

  const renderStatusIcon = () => {
    switch (invoice.status) {
      case 'PAID':
        return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'CANCELLED':
      case 'REFUNDED':
        return <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'DRAFT':
        return <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />;
      default:
        return <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />;
    }
  };

  // ==================== INTERFACE ====================

  return (
    <div className="min-h-screen bg-[#D5D9E0]/65 px-4 py-8 sm:px-6 lg:px-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-container grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left 8-col Status Stepper + Formal White Paper Invoice Sheet */}
        <div className="lg:col-span-8 space-y-5">
          <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-300 bg-[#ECEFF4] px-3 py-2 shadow-subtle print:hidden">
            <nav aria-label="Invoice lifecycle stages" className="flex flex-wrap items-center gap-1 sm:gap-2">
              {stepItems.map((step, idx) => {
                const isCurrent = statusMeta.stage === step.num;
                const isComplete = statusMeta.stage > step.num;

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
                              isCurrent ? 'bg-emerald-600' : 'bg-slate-400'
                            )}
                          />
                        )}
                      </span>
                      <span>{step.label}</span>
                    </div>
                    {idx < stepItems.length - 1 && (
                      <span aria-hidden="true" className="text-xs text-slate-400 select-none">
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
                    onClick={() => {
                      setActionsOpen(false);
                      window.print();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-navy-900"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    Print / Save as PDF
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleCopyInvoiceNumber}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-navy-900"
                  >
                    <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    Copy Invoice Number
                  </button>
                </div>
              )}
            </div>
          </div>

          <main className="border border-slate-300 bg-white p-7 shadow-[0_10px_28px_-10px_rgba(11,27,53,0.18)] sm:p-10 print:border-0 print:p-0 print:shadow-none">
            {/* HEADER */}
            <div className="flex flex-col justify-between gap-6 border-b border-slate-300 pb-7 sm:flex-row sm:items-start">
              <div>
                <BrandLogo />
                <p className="mt-3 text-xs text-slate-500">Printer · Server · Wi-Fi Support</p>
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

            {/* BILL TO & INVOICE HEADER */}
            <div className="mt-7 flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
              <div className="text-xs leading-relaxed text-slate-700 sm:pl-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Billed To
                </p>
                <h2 className="mt-1 font-display text-sm font-bold text-navy-900">
                  {invoice.supportSession.customer.name}
                </h2>
                <p className="mt-0.5 text-slate-600">
                  Customer ID: {invoice.supportSession.customer.customerNumber}
                </p>
                <p className="mt-0.5 text-slate-600">
                  Category: {invoice.supportSession.category}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <h1 className="font-display text-xl font-normal tracking-tight text-navy-900 sm:text-2xl">
                  INVOICE <span className="font-bold break-all">{invoice.invoiceNumber}</span>
                </h1>
                <p className="mt-1.5 text-sm font-medium text-navy-900">{issuedDate}</p>
                <p className="mt-0.5 text-xs text-slate-600">Currency: {invoice.currency}</p>
                <p className="mt-0.5 text-xs font-semibold text-navy-900">
                  {invoice.status === 'SENT' ? 'Awaiting Payment' : invoice.status}
                </p>
              </div>
            </div>

            {/* TECHNICAL DIAGNOSIS */}
            <section className="mt-7 rounded-sm border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Technical Diagnosis
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 sm:text-sm">
                {invoice.supportSession.diagnosis}
              </p>
            </section>

            {/* LINE ITEMS TABLE */}
            <div className="mt-8 overflow-x-auto">
              <table className="min-w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-400 text-navy-900">
                    <th className="py-2 pr-3 text-left font-bold">Qty</th>
                    <th className="py-2 px-3 text-left font-bold">Details</th>
                    <th className="py-2 px-3 text-right font-bold">
                      Rate ({invoice.currency})
                    </th>
                    <th className="py-2 pl-3 text-right font-bold">
                      Amount ({invoice.currency})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  {invoice.items.map((item, index) => (
                    <tr key={index} className="bg-slate-100/80 text-slate-800">
                      <td className="py-2.5 pr-3 whitespace-nowrap">{item.quantity}</td>
                      <td className="py-2.5 px-3 font-medium text-navy-900">
                        {item.description}
                      </td>
                      <td className="py-2.5 px-3 text-right">{decimalAmount(item.unitPrice)}</td>
                      <td className="py-2.5 pl-3 text-right font-medium">
                        {decimalAmount(item.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={2} />
                    <td className="py-2 px-3 text-right font-medium text-slate-600">Subtotal</td>
                    <td className="py-2 pl-3 text-right font-medium text-navy-900">
                      {money(invoice.subtotal)}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={2} />
                    <td className="py-2 px-3 text-right font-medium text-slate-600">Tax</td>
                    <td className="py-2 pl-3 text-right font-medium text-navy-900">
                      {money(invoice.taxAmount)}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={2} />
                    <td className="py-2 px-3 text-right font-medium text-slate-600">Discount</td>
                    <td className="py-2 pl-3 text-right font-medium text-navy-900">
                      −{money(invoice.discount)}
                    </td>
                  </tr>
                  <tr className="border-t border-b border-slate-400 text-navy-900">
                    <td colSpan={2} />
                    <td className="py-2.5 px-3 text-right font-bold">
                      {invoice.currency} Total
                    </td>
                    <td className="py-2.5 pl-3 text-right font-bold">
                      {money(invoice.totalAmount)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {invoice.notes && (
              <section className="mt-7 border-t border-slate-200 pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Additional Notes
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 sm:text-sm">
                  {invoice.notes}
                </p>
              </section>
            )}

            {/* PAYMENT DETAILS & OTHER INFORMATION */}
            <div className="mt-10 grid gap-8 border-t border-slate-200 pt-7 sm:grid-cols-2">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">Payment Details</h2>
                <div className="mt-2.5 space-y-1 text-xs leading-relaxed text-slate-700">
                  <p className="font-medium text-navy-900">PayPal / Online Invoice Settlement</p>
                  <p>
                    <span className="font-bold text-navy-900">Payment Reference:</span>{' '}
                    <span className="font-mono">{invoice.invoiceNumber}</span>
                  </p>
                  <p>
                    <span className="font-bold text-navy-900">Customer Number:</span>{' '}
                    <span className="font-mono">{invoice.supportSession.customer.customerNumber}</span>
                  </p>
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Other Information
                </h2>
                <div className="mt-2.5 space-y-1 text-xs leading-relaxed text-slate-700">
                  <p>
                    <span className="font-bold text-navy-900">Company Registration Number:</span>{' '}
                    Pending Sign-Off
                  </p>
                  <p>
                    <span className="font-bold text-navy-900">Support Discipline:</span>{' '}
                    {invoice.supportSession.category}
                  </p>
                </div>
              </div>
            </div>

            <footer className="mt-8 flex items-center justify-between gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-2 font-semibold text-navy-900">
                <ShieldCheck className="h-4 w-4 text-corporate-blue" aria-hidden="true" />
                Totals calculated authoritatively by backend services.
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-slate-400" aria-hidden="true" />
                Thank you for choosing Lin &amp; S Corporation.
              </span>
            </footer>
          </main>
        </div>

        {/* Right 4-col Metadata & Highlighted PayPal Status Sidebar */}
        <aside className="lg:col-span-4 space-y-5 print:hidden">
          <div className="rounded-md border border-slate-300 bg-[#ECEFF4] p-5 shadow-subtle">
            <p className="text-xs font-medium text-slate-600">Total value</p>
            <p className="mt-0.5 font-display text-3xl font-bold tracking-tight text-navy-900 tabular-nums">
              {money(invoice.totalAmount)}
            </p>

            <dl className="mt-5 space-y-3 text-xs">
              <div>
                <dt className="text-slate-600">Created</dt>
                <dd className="mt-0.5 font-bold text-navy-900">{shortDate}</dd>
              </div>
              <div>
                <dt className="text-slate-600">Contact</dt>
                <dd className="mt-0.5 font-semibold text-[#1D4ED8]">
                  {invoice.supportSession.customer.name}
                </dd>
              </div>
              <div>
                <dt className="text-slate-600">Online Document</dt>
                <dd className="mt-1">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Print / Save as PDF <span aria-hidden="true">→</span>
                  </button>
                </dd>
              </div>
            </dl>
          </div>

          <div
            role="status"
            aria-live="polite"
            className="rounded-md border border-slate-300 bg-white p-5 shadow-card"
          >
            <h2 className="font-display text-sm font-bold text-navy-900">PayPal payment status</h2>

            <div
              className={cn(
                'mt-4 flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-xs font-bold',
                statusMeta.pillClass
              )}
            >
              {renderStatusIcon()}
              <span>{statusMeta.pillLabel}</span>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-700">{statusMeta.summary}</p>

            <div className="mt-5 space-y-2.5 border-t border-slate-200 pt-4">
              {invoice.status === 'PAID' ? (
                <div className="rounded-sm bg-emerald-50 p-3 text-center text-xs font-semibold text-emerald-700">
                  Payment Completed
                </div>
              ) : safePaymentUrl ? (
                <a
                  href={safePaymentUrl}
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-navy-900 p-3.5 text-xs font-semibold text-white transition-colors hover:bg-navy-800"
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  Pay {money(invoice.totalAmount)} Securely
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-sm bg-slate-200 p-3.5 text-xs font-semibold text-slate-600"
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  Online Payment Unavailable
                </button>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-slate-300 bg-white p-3 text-xs font-medium text-navy-900 transition-colors hover:border-navy-900"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print / Save as PDF
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
