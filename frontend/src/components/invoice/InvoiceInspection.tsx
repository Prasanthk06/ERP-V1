import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock3, FileText } from 'lucide-react';
import { ErrorState } from '@/components/common/StateFeedback';
import { invoiceService } from '@/services/invoice.service';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

export function InvoiceInspection({ invoiceId }: { invoiceId: string }) {
  const query = useQuery({
    queryKey: ['staff-invoice', invoiceId],
    queryFn: () => invoiceService.getById(invoiceId),
  });
  if (query.isPending) return <div role="status" className="flex min-h-56 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500"><span className="mr-3 h-5 w-5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />Loading invoice details…</div>;
  if (query.isError) {
    return <ErrorState description="Unable to load invoice details." onRetry={() => query.refetch()} />;
  }

  const invoice = query.data;
  const money = (amount: string) => formatCurrency(Number(amount), invoice.currency);
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 px-5 py-6 text-white sm:px-7">
        <div className="flex items-start gap-4">
          <span className="rounded-xl border border-white/15 bg-white/10 p-3"><FileText className="h-5 w-5 text-indigo-200" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Invoice details</p>
            <h3 className="mt-1 break-all font-mono text-sm font-bold !text-white sm:text-base">{invoice.invoiceNumber}</h3>
            <p className="mt-2 text-sm text-indigo-100">{formatDateTime(invoice.createdAt)}</p>
          </div>
          <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold">{invoice.status.replaceAll('_', ' ')}</span>
        </div>
        <div className="mt-5 flex flex-wrap gap-4 text-xs text-indigo-100">
          {invoice.paidAt && <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" />Paid {formatDateTime(invoice.paidAt)}</span>}
          {invoice.dueDate && <span className="inline-flex items-center gap-1.5"><Clock3 className="h-4 w-4" />Link expires {formatDateTime(invoice.dueDate)}</span>}
        </div>
      </header>
      <div className="space-y-5 p-4 sm:p-6">
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3">Service item</th><th className="px-4 py-3">Quantity</th><th className="px-4 py-3">Unit price</th><th className="px-4 py-3 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((item, index) => (
                <tr key={index}><td className="px-4 py-3.5 font-medium text-slate-800">{item.description}</td><td className="px-4 py-3.5 text-slate-600">{item.quantity}</td><td className="px-4 py-3.5 tabular-nums text-slate-600">{money(item.unitPrice)}</td><td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">{money(item.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          {invoice.notes ? <div className="max-w-xl"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">Invoice notes</p><p className="whitespace-pre-wrap text-sm text-slate-600">{invoice.notes}</p></div> : <span />}
          <dl className="grid w-full max-w-sm grid-cols-2 gap-x-8 gap-y-2 rounded-xl bg-slate-50 p-4 text-sm sm:w-auto">
            <dt className="text-slate-500">Subtotal</dt><dd className="text-right tabular-nums text-slate-700">{money(invoice.subtotal)}</dd>
            {Number(invoice.taxAmount) !== 0 && <><dt className="text-slate-500">Tax</dt><dd className="text-right tabular-nums text-slate-700">{money(invoice.taxAmount)}</dd></>}
            {Number(invoice.discount) !== 0 && <><dt className="text-slate-500">Discount</dt><dd className="text-right tabular-nums text-slate-700">{money(invoice.discount)}</dd></>}
            <dt className="mt-1 border-t border-slate-200 pt-3 font-semibold text-slate-900">Total</dt><dd className="mt-1 border-t border-slate-200 pt-2 text-right font-display text-xl font-bold tabular-nums text-indigo-900">{money(invoice.totalAmount)} <span className="text-xs">{invoice.currency}</span></dd>
          </dl>
        </div>
      </div>
    </article>
  );
}
