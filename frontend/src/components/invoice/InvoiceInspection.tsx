import { useQuery } from '@tanstack/react-query';
import { ErrorState } from '@/components/common/StateFeedback';
import { invoiceService } from '@/services/invoice.service';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

export function InvoiceInspection({ invoiceId }: { invoiceId: string }) {
  const query = useQuery({
    queryKey: ['staff-invoice', invoiceId],
    queryFn: () => invoiceService.getById(invoiceId),
  });
  if (query.isPending) return <p role="status">Loading invoice…</p>;
  if (query.isError) {
    return <ErrorState description="Unable to load invoice details." onRetry={() => query.refetch()} />;
  }

  const invoice = query.data;
  const money = (amount: string) => formatCurrency(Number(amount), invoice.currency);
  return (
    <article className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 text-sm sm:p-6">
      <header>
        <h3 className="break-all text-base font-bold text-navy-900">{invoice.invoiceNumber}</h3>
        <p className="mt-1 text-slate-600">{invoice.status} · {formatDateTime(invoice.createdAt)}</p>
        {invoice.paidAt && <p className="text-slate-600">Paid {formatDateTime(invoice.paidAt)}</p>}
        {invoice.dueDate && <p className="text-slate-600">Payment link expiry {formatDateTime(invoice.dueDate)}</p>}
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-slate-600">
            <tr><th className="p-3">Service item</th><th className="p-3">Quantity</th><th className="p-3">Unit price</th><th className="p-3 text-right">Amount</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoice.items.map((item, index) => (
              <tr key={index}><td className="p-3">{item.description}</td><td className="p-3">{item.quantity}</td><td className="p-3">{money(item.unitPrice)}</td><td className="p-3 text-right">{money(item.amount)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="ml-auto grid max-w-sm grid-cols-2 gap-2 text-slate-700">
        <dt>Subtotal</dt><dd className="text-right">{money(invoice.subtotal)}</dd>
        <dt>Tax</dt><dd className="text-right">{money(invoice.taxAmount)}</dd>
        <dt>Discount</dt><dd className="text-right">{money(invoice.discount)}</dd>
        <dt className="font-bold">Total</dt><dd className="text-right font-bold">{money(invoice.totalAmount)} {invoice.currency}</dd>
      </dl>
      {invoice.notes && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-slate-600">{invoice.notes}</p>}
    </article>
  );
}
