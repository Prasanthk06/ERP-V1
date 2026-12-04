import React, { useState } from 'react';
import { Link } from 'react-router-dom';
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
  const [selectedTx, setSelectedTx] = useState<PaymentTransaction | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-payments', search, statusFilter, page],
    queryFn: () => adminService.getPayments({ search, status: statusFilter, page, pageSize: 6 }),
  });

  const canRefund = Boolean(adminUser?.permissions.issueRefunds);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">Payment Management</h1>
        <p className="mt-1 text-xs text-slate-600">
          Review gateway settlement transactions, providers, and backend-verified payment statuses.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 border border-slate-200 bg-white p-4">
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
            className="w-full rounded-sm border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-corporate-blue focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter transactions by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-navy-900"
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
        <div className="overflow-hidden border border-slate-200 bg-white shadow-subtle">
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
                        onClick={() => setSelectedTx(tx)}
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
        onClose={() => setSelectedTx(null)}
        variant="drawer"
        title={`Transaction ${selectedTx?.transactionId ?? ''}`}
        description={selectedTx?.serviceName}
      >
        {selectedTx && (
          <div className="space-y-5 text-xs">
            <div className="grid gap-3 border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Customer</p>
                <p className="font-semibold text-navy-900">{selectedTx.customerName}</p>
                <p className="text-slate-600">{selectedTx.customerEmail}</p>
              </div>
              <div>
                <p className="text-slate-500">Order Reference</p>
                <p className="font-mono font-semibold text-navy-900">{selectedTx.orderNumber}</p>
              </div>
              <div>
                <p className="text-slate-500">Amount</p>
                <p className="font-display text-base font-bold text-navy-900 tabular-nums">
                  {formatCurrency(selectedTx.amount, selectedTx.currency)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <div className="mt-1">
                  <PaymentStatusBadge status={selectedTx.status} />
                </div>
              </div>
            </div>

            {selectedTx.failureReason && (
              <div className="border border-red-200 bg-red-50 p-3 text-red-900">
                <strong>Gateway Note:</strong> {selectedTx.failureReason}
              </div>
            )}

            <div className="flex items-center justify-between border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="font-semibold text-navy-900">Formal Payment Receipt</p>
                <p className="text-slate-600">
                  Open printable invoice &amp; settlement status sheet for {selectedTx.orderNumber}.
                </p>
              </div>
              <Link
                to={`/payment/status?orderId=${encodeURIComponent(selectedTx.orderId)}`}
                className="inline-flex items-center gap-1.5 rounded-sm border border-slate-300 bg-white px-3 py-1.5 font-semibold text-navy-900 hover:border-navy-900"
              >
                View Receipt
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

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
