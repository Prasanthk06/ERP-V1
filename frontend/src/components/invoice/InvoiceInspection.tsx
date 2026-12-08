import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock3, FileText } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { PayPalBrandLogo } from '@/components/checkout/PaymentBrandLogos';
import { ErrorState } from '@/components/common/StateFeedback';
import { siteConfig } from '@/config/site.config';
import { invoiceService } from '@/services/invoice.service';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

export function InvoiceInspection({ invoiceId }: { invoiceId: string }) {
  const query = useQuery({
    queryKey: ['staff-invoice', invoiceId],
    queryFn: () => invoiceService.getById(invoiceId),
  });

  if (query.isPending) {
    return (
      <div role="status" className="flex min-h-56 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
        <span className="mr-3 h-5 w-5 animate-spin rounded-full border-2 border-blue-700 border-t-transparent" />
        Loading invoice details.
      </div>
    );
  }

  if (query.isError) {
    return <ErrorState description="Unable to load invoice details." onRetry={() => query.refetch()} />;
  }

  const invoice = query.data;
  const customer = invoice.customer ?? invoice.supportSession?.customer;
  const money = (amount: string) => formatCurrency(Number(amount), invoice.currency);
  const status = invoice.status.replaceAll('_', ' ');

  return (
    <article className="mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_18px_50px_-32px_rgba(15,35,65,0.45)]">
      <header className="flex flex-col gap-5 bg-[#123B70] px-6 py-6 text-white sm:flex-row sm:items-center sm:justify-between sm:px-9">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-100">Invoice</p>
          <h2 className="mt-2 break-all font-display text-lg font-bold tracking-tight text-white sm:text-xl">{invoice.invoiceNumber}</h2>
          <p className="mt-1 text-sm text-blue-100">Issued {formatDateTime(invoice.createdAt)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 self-start rounded-lg border border-white/25 bg-white/10 px-4 py-3 sm:self-center">
          <div>
            <p className="text-xs text-blue-100">{invoice.status === 'PAID' ? 'Total paid' : 'Total due'}</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-white">{money(invoice.totalAmount)}</p>
          </div>
          <span className="rounded-full border border-white/30 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">{status}</span>
        </div>
      </header>

      <div className="space-y-7 p-5 sm:p-8">
        <section className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-start">
          <div>
            <BrandLogo compact className="mb-3" />
            <p className="text-xs text-slate-500">Technical support and infrastructure services</p>
          </div>
          <address className="max-w-md text-left text-sm not-italic leading-6 text-slate-600 sm:text-right">
            <span className="font-semibold text-slate-900">{siteConfig.companyName}</span><br />
            {siteConfig.contact.addressLine1}<br />
            {siteConfig.contact.addressLine2}<br />
            {siteConfig.contact.email}
          </address>
        </section>

        <section className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-slate-500">Bill to</p>
            <p className="mt-2 font-semibold text-slate-950">{customer?.name || 'Customer'}</p>
            {customer?.company && <p className="text-sm text-slate-600">{customer.company}</p>}
            {customer?.email && <p className="text-sm text-slate-600">{customer.email}</p>}
            {customer?.phone && <p className="text-sm text-slate-600">{customer.phone}</p>}
            {customer?.customerNumber && <p className="mt-1 text-xs text-slate-500">Customer ID: {customer.customerNumber}</p>}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm sm:justify-self-end">
            <dt className="text-slate-500">Invoice date</dt><dd className="text-right font-medium text-slate-800">{formatDateTime(invoice.createdAt)}</dd>
            <dt className="text-slate-500">Billing country</dt><dd className="text-right font-medium text-slate-800">{invoice.billingCountry || '—'}</dd>
            <dt className="text-slate-500">Currency</dt><dd className="text-right font-medium text-slate-800">{invoice.currency}</dd>
            <dt className="text-slate-500">Status</dt><dd className="text-right font-semibold text-slate-900">{status}</dd>
          </dl>
        </section>

        {(invoice.technicalIssue || invoice.serviceDiagnosis || invoice.supportSession?.diagnosis) && (
          <section className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Service details</p>
            {invoice.technicalIssue && <p className="mt-2 text-sm leading-5 text-slate-700">{invoice.technicalIssue}</p>}
            {(invoice.serviceDiagnosis || invoice.supportSession?.diagnosis) && <p className="mt-1 text-sm leading-5 text-slate-700">{invoice.serviceDiagnosis || invoice.supportSession?.diagnosis}</p>}
          </section>
        )}

        <section className="overflow-hidden rounded-lg border border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-[#123B70] text-xs font-semibold uppercase tracking-wide text-white">
                <tr><th className="px-4 py-3">#</th><th className="px-4 py-3">Item &amp; description</th><th className="px-4 py-3 text-right">Qty</th><th className="px-4 py-3 text-right">Unit price</th><th className="px-4 py-3 text-right">Amount</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoice.items.map((item, index) => (
                  <tr key={item.id ?? `${item.description}-${index}`} className="even:bg-slate-50/70">
                    <td className="px-4 py-3.5 text-slate-500">{index + 1}</td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">{item.description}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-600">{item.quantity}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-600">{money(item.unitPrice)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">{money(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col gap-6 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            {invoice.notes && <><p className="text-xs font-bold uppercase tracking-[0.15em] text-slate-500">Notes</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{invoice.notes}</p></>}
            {invoice.resolutionSummary && <><p className="mt-4 text-xs font-bold uppercase tracking-[0.15em] text-slate-500">Resolution</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{invoice.resolutionSummary}</p></>}
          </div>
          <dl className="w-full max-w-sm shrink-0 space-y-2.5 text-sm">
            <div className="flex justify-between gap-5"><dt className="text-slate-600">Subtotal</dt><dd className="tabular-nums text-slate-800">{money(invoice.subtotal)}</dd></div>
            {Number(invoice.taxAmount) !== 0 && <div className="flex justify-between gap-5"><dt className="text-slate-600">Tax</dt><dd className="tabular-nums text-slate-800">{money(invoice.taxAmount)}</dd></div>}
            {Number(invoice.discount) !== 0 && <div className="flex justify-between gap-5"><dt className="text-slate-600">Discount</dt><dd className="tabular-nums text-slate-800">−{money(invoice.discount)}</dd></div>}
            <div className="flex justify-between gap-5 border-t-2 border-[#123B70] pt-3 text-base font-bold"><dt className="text-slate-950">{invoice.status === 'PAID' ? 'Total paid' : 'Balance due'}</dt><dd className="tabular-nums text-[#123B70]">{money(invoice.totalAmount)} <span className="text-xs">{invoice.currency}</span></dd></div>
          </dl>
        </section>

        <section className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-sm font-bold text-slate-900">Payment information</p>
            <PayPalBrandLogo className="mt-3" />
            <p className="mt-3 text-xs leading-5 text-slate-600">Payment reference: <span className="break-all font-medium text-slate-800">{invoice.invoiceNumber}</span></p>
            <p className="text-xs leading-5 text-slate-600">Payment status: <span className="font-medium text-slate-800">{status}</span></p>
            {invoice.paidAt && <p className="text-xs leading-5 text-slate-600">Paid on: <span className="font-medium text-slate-800">{formatDateTime(invoice.paidAt)}</span></p>}
          </div>
          <div className="sm:text-right">
            <p className="text-sm font-bold text-slate-900">Thank you for your business.</p>
            <p className="mt-2 text-xs leading-5 text-slate-600">For invoice questions, contact {siteConfig.contact.email}.</p>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5"><FileText className="h-3.5 w-3.5 text-blue-700" />Invoice totals are calculated by the billing system.</span>
          <span className="inline-flex items-center gap-1.5">
            {invoice.status === 'PAID' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Clock3 className="h-3.5 w-3.5 text-blue-700" />}
            {invoice.paidAt ? `Payment received ${formatDateTime(invoice.paidAt)}` : invoice.dueDate ? `Due ${formatDateTime(invoice.dueDate)}` : 'Payment terms as agreed'}
          </span>
        </footer>
      </div>
    </article>
  );
}
