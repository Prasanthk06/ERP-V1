import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/common/StateFeedback';
import { InvoiceBuilder } from './InvoiceBuilder';
import { InvoiceInspection } from './InvoiceInspection';
import { apiClient } from '@/services/api';
import { env } from '@/config/env';
import { formatCurrency, formatDateTime } from '@/utils/formatters';
import type { ApiResponse } from '@/types/api.types';
import type { CustomerRecord } from '@/types/domain.types';
import type { Invoice } from '@/services/invoice.service';

type HistoryInvoice = Pick<Invoice, 'id' | 'invoiceNumber' | 'status' | 'totalAmount' | 'currency' | 'createdAt' | 'dueDate'>;
interface CustomerCase {
  id: string;
  status: string;
  category: string;
  issue: string | null;
  diagnosis: string | null;
  customer: { customerNumber: number };
  invoices: HistoryInvoice[];
}

export function CustomerInvoiceHistory({ customer, portal }: { customer: CustomerRecord; portal: 'admin' | 'agent' }) {
  const client = useQueryClient();
  const [generating, setGenerating] = useState(false);
  const [caseId, setCaseId] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const queryKey = ['customer-invoices', portal, customer.id];
  const history = useQuery({
    queryKey,
    enabled: !env.useMockApi,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<{ supportSessions: CustomerCase[] }>>(
        `/${portal}/customers/${customer.id}`
      );
      return data.data.supportSessions;
    },
  });

  const cases = history.data ?? [];
  const invoices = cases.flatMap((supportCase) =>
    supportCase.invoices.map((invoice) => ({ ...invoice, supportCase }))
  ).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const canInvoice = (supportCase: CustomerCase) => supportCase.status === 'ACTIVE' ||
    (portal === 'admin' && supportCase.status === 'CLOSED');
  const eligible = cases.filter((supportCase) => canInvoice(supportCase) &&
    supportCase.invoices.every((invoice) => invoice.status !== 'DRAFT'));
  const direct = portal === 'admin' && history.isSuccess && !cases.some((supportCase) => supportCase.status === 'BILLING' && supportCase.invoices.some((invoice) => invoice.status === 'DRAFT'));
  const selected = cases.find((supportCase) => supportCase.id === caseId);

  const refresh = () => {
    for (const key of [queryKey, ['admin-customers'], ['admin-orders'], ['admin-payments'], ['admin-dispatch-overview']]) {
      void client.invalidateQueries({ queryKey: key });
    }
  };

  return (
    <section className="space-y-4 rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-navy-900">Invoice history</h3>
          <p className="mt-1 text-xs text-slate-600">Review this customer's invoices and create an invoice from an eligible case or an admin billing record.</p>
        </div>
        <Button type="button" size="sm" disabled={!eligible.length && !direct}
          onClick={() => { setCaseId(eligible[0]?.id ?? ''); setGenerating(true); setInvoiceId(''); }}>
          <Plus className="h-4 w-4" /> Generate New Invoice
        </Button>
      </header>
      {history.isError ? <ErrorState description="Unable to load invoice history." onRetry={() => history.refetch()} />
        : !env.useMockApi && history.isPending ? <p role="status" className="text-sm text-slate-600">Loading invoice history…</p>
        : invoices.length === 0 ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No invoices recorded.</p>
        : (
          <div className="divide-y divide-slate-100">
            {invoices.map((invoice) => (
              <div key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="break-all font-semibold text-navy-900">{invoice.invoiceNumber}</p>
                  <p className="text-xs text-slate-600">{formatDateTime(invoice.createdAt)} · {invoice.status}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{formatCurrency(Number(invoice.totalAmount), invoice.currency)} {invoice.currency}</span>
                  <Button type="button" variant="outline" size="sm"
                    onClick={() => { setGenerating(false); setInvoiceId(invoiceId === invoice.id ? '' : invoice.id); }}>
                    {invoiceId === invoice.id ? 'Hide details' : 'Inspect invoice'}
                  </Button>
                  {invoice.status === 'DRAFT' && (canInvoice(invoice.supportCase) || (portal === 'admin' && invoice.supportCase.status === 'BILLING')) && (
                    <Button type="button" size="sm" onClick={() => { setCaseId(invoice.supportCase.id); setGenerating(true); setInvoiceId(''); }}>
                      Continue draft
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      {!history.isPending && !history.isError && !eligible.length && !direct && !generating && (
        <p className="text-xs text-slate-600">
          {cases.some(canInvoice)
            ? 'Continue the existing draft before starting another invoice for that case.'
            : portal === 'admin' ? 'Continue the existing billing draft to finish this invoice.'
              : 'A new invoice requires an active support case.'}
        </p>
      )}
      <Modal open={Boolean(invoiceId)} onClose={() => setInvoiceId('')} variant="fullscreen" title="Invoice details">
        {invoiceId && <div className="mx-auto max-w-5xl"><InvoiceInspection invoiceId={invoiceId} /></div>}
      </Modal>
      {generating && !selected && portal === 'admin' && (
        <div className="space-y-4 border-t border-slate-200 pt-4">
          <Button type="button" variant="outline" size="sm" onClick={() => setGenerating(false)}>Close invoice builder</Button>
          <InvoiceBuilder customerId={customer.id} customerName={customer.fullName}
            billingOnly invoiceOnly draftsOnly onInvoiceGenerated={refresh} />
        </div>
      )}
      {generating && selected && (
        <div className="space-y-4 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            {eligible.some((supportCase) => supportCase.id === selected.id) ? (
              <label className="text-sm font-semibold text-navy-900">Support case
                <select className="mt-1 block max-w-full rounded-lg border border-slate-300 p-2 text-sm"
                  value={selected.id} onChange={(event) => setCaseId(event.target.value)}>
                  {eligible.map((supportCase) => <option key={supportCase.id} value={supportCase.id}>{supportCase.issue || supportCase.category} · {supportCase.id.slice(0, 8)}</option>)}
                </select>
              </label>
            ) : <p className="text-sm font-semibold">{selected.issue || selected.category}</p>}
            <Button type="button" variant="outline" size="sm" onClick={() => setGenerating(false)}>Close invoice builder</Button>
          </div>
          <InvoiceBuilder key={selected.id} sessionId={selected.id} customerNumber={selected.customer.customerNumber}
            customerName={customer.fullName} existingIssue={selected.issue} existingDiagnosis={selected.diagnosis}
            draftsOnly billingOnly={selected.status === 'BILLING'} invoiceOnly={selected.status !== 'ACTIVE'} onInvoiceGenerated={refresh} />
        </div>
      )}
    </section>
  );
}
