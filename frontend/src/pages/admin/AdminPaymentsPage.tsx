import React, { useState } from 'react';
import { InvoiceInspection } from '@/components/invoice/InvoiceInspection';
import { env } from '@/config/env';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Eye, Lock, Search } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { TableSkeleton } from '@/components/common/SkeletonLoader';
import { EmptyState, ErrorState } from '@/components/common/StateFeedback';
import { PaymentStatusBadge } from '@/components/common/StatusBadge';
import { PaymentProviderLogo } from '@/components/checkout/PaymentBrandLogos';
import { PaginationControls } from '@/components/dashboard/PaginationControls';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useAppStore } from '@/store/useAppStore';
import { formatCurrency, formatDateTime } from '@/utils/formatters';
import type { PaymentTransaction } from '@/types/domain.types';

export const AdminPaymentsPage: React.FC = () => {
  const adminUser = useAppStore((s) => s.adminUser);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [showInvoice, setShowInvoice] = useState(false);
  const [selectedTx, setSelectedTx] = useState<PaymentTransaction | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-payments', search, statusFilter, page],
    queryFn: () => adminService.getPayments({ search, status: statusFilter, page, pageSize: 6 }),
  });

  const canRefund = Boolean(adminUser?.permissions.issueRefunds);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-indigo-100 bg-gradient-to-r from-white via-indigo-50/70 to-blue-50 px-6 py-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Finance workspace</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-navy-900">Payments</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review payment records, gateway providers, settlement details, and linked invoices.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by transaction ID, order number, or customer..."
            aria-label="Search payment transactions"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <select
          aria-label="Filter transactions by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-navy-900 shadow-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="payment_successful">Verified &amp; Paid</option>
          <option value="payment_pending">Pending</option>
          <option value="payment_failed">Failed</option>
        </select>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : 'Unable to load payment records.'}
          onRetry={() => refetch()}
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No transactions found"
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch('');
            setStatusFilter('all');
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Currency</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-mono font-semibold text-navy-900">
                      {tx.transactionId}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-navy-900">{tx.customerName}</p>
                      <p className="text-slate-500">{tx.orderNumber}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-navy-900 tabular-nums">
                      {formatCurrency(tx.amount, tx.currency)}
                    </td>
                    <td className="px-4 py-3.5">{tx.currency}</td>
                    <td className="px-4 py-3.5">
                      <PaymentProviderLogo provider={tx.provider} />
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{formatDateTime(tx.paidAt)}</td>
                    <td className="px-4 py-3.5">
                      <PaymentStatusBadge status={tx.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => { setSelectedTx(tx); setShowInvoice(true); }}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls meta={data.meta} onPageChange={setPage} />
        </div>
      )}

      <Modal
        open={Boolean(selectedTx)}
        onClose={() => { setSelectedTx(null); setShowInvoice(false); }}
        variant="fullscreen"
        title={`Transaction ${selectedTx?.transactionId ?? ''}`}
        description={selectedTx?.serviceName}
      >
        {selectedTx && (
          <div className="mx-auto w-full max-w-5xl space-y-5 py-2 text-sm">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-blue-900 px-5 py-6 text-white sm:px-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Payment record</p><h2 className="mt-1 break-all font-mono text-sm font-bold !text-white sm:text-base">{selectedTx.transactionId}</h2><p className="mt-2 text-sm text-indigo-100">{selectedTx.serviceName}</p></div>
                  <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3"><p className="text-xs text-indigo-100">Recorded amount</p><p className="mt-1 font-display text-2xl font-bold tabular-nums">{formatCurrency(selectedTx.amount, selectedTx.currency)}</p></div>
                </div>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Customer</p>
                <p className="font-semibold text-navy-900">{selectedTx.customerName}</p>
                <p className="text-slate-600">{selectedTx.customerEmail}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Order Reference</p>
                <p className="font-mono font-semibold text-navy-900">{selectedTx.orderNumber}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Amount</p>
                <p className="font-display text-base font-bold text-navy-900 tabular-nums">
                  {formatCurrency(selectedTx.amount, selectedTx.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Status</p>
                <div className="mt-1">
                  <PaymentStatusBadge status={selectedTx.status} />
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Payment provider</p>
                <div className="mt-1"><PaymentProviderLogo provider={selectedTx.provider} /></div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Payment date</p>
                <p className="mt-1 font-medium text-slate-700">{formatDateTime(selectedTx.paidAt)}</p>
              </div>
              </div>
            </section>

            {selectedTx.failureReason && (
              <div className="border border-red-200 bg-red-50 p-3 text-red-900">
                <strong>Gateway Note:</strong> {selectedTx.failureReason}
              </div>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              {env.useMockApi ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Payment summary</p>
                  <h3 className="mt-1 font-display text-base font-bold text-navy-900">Invoice snapshot</h3>
                  <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                    <div className="grid grid-cols-[1fr_auto] gap-4 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500"><span>Service</span><span>Amount</span></div>
                    <div className="grid grid-cols-[1fr_auto] items-center gap-4 px-4 py-4 text-sm"><div><p className="font-semibold text-slate-800">{selectedTx.serviceName}</p><p className="mt-1 text-xs text-slate-500">Order {selectedTx.orderNumber}</p></div><p className="font-display text-base font-bold tabular-nums text-indigo-900">{formatCurrency(selectedTx.amount, selectedTx.currency)}</p></div>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">Payment status and transaction details are shown above.</p>
                </div>
              ) : (
                <>
                <Button type="button" variant="outline" size="sm" onClick={() => setShowInvoice((open) => !open)}>
                  {showInvoice ? 'Hide invoice' : selectedTx.status === 'payment_successful' ? 'View Receipt' : 'View Invoice'}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                {showInvoice && <div className="mt-4"><InvoiceInspection invoiceId={selectedTx.orderId} /></div>}
                </>
              )}
            </section>

            <div className="border border-slate-200 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-navy-900">
                <Lock className="h-4 w-4 text-slate-500" />
                Refund Operations
              </div>
              {!canRefund || !selectedTx.refundSupportedByBackend ? (
                <p className="text-slate-600">
                  Refund controls are disabled until backend gateway refund endpoints and explicit
                  administrator refund permissions are provisioned.
                </p>
              ) : (
                <Button type="button" variant="danger" size="sm">
                  Issue Backend Refund
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
