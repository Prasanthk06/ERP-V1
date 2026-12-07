import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Search } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { TableSkeleton } from '@/components/common/SkeletonLoader';
import { EmptyState, ErrorState } from '@/components/common/StateFeedback';
import { OnboardingStatusBadge, PaymentStatusBadge } from '@/components/common/StatusBadge';
import { PaginationControls } from '@/components/dashboard/PaginationControls';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatDateTime } from '@/utils/formatters';
import type { OrderRecord } from '@/types/domain.types';

export const AdminOrdersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-orders', search, statusFilter, page],
    queryFn: () => adminService.getOrders({ search, status: statusFilter, page, pageSize: 6 }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">Order Management</h1>
        <p className="mt-1 text-xs text-slate-600">
          Track corporate service orders, tax-inclusive amounts, payment verification, and
          onboarding readiness.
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
            placeholder="Search by order number, customer, or service..."
            aria-label="Search orders"
            className="w-full rounded-sm border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-corporate-blue focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter orders by payment status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-navy-900"
        >
          <option value="all">All Payment Statuses</option>
          <option value="payment_successful">Verified &amp; Paid</option>
          <option value="payment_pending">Pending</option>
          <option value="payment_failed">Failed</option>
          <option value="payment_cancelled">Cancelled</option>
        </select>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : 'Unable to load orders.'}
          onRetry={() => refetch()}
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No orders matched"
          actionLabel="Reset Filters"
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
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Purchased Service</th>
                  <th className="px-4 py-3">Order Date</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Onboarding</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-mono font-semibold text-navy-900">
                      {ord.orderNumber}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-navy-900">{ord.customerName}</p>
                      <p className="text-slate-500">{ord.companyName}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{ord.serviceName}</td>
                    <td className="px-4 py-3.5 text-slate-600">{formatDateTime(ord.createdAt)}</td>
                    <td className="px-4 py-3.5 font-semibold text-navy-900 tabular-nums">
                      {formatCurrency(ord.finalPayableAmount, ord.currency)}
                    </td>
                    <td className="px-4 py-3.5">
                      <PaymentStatusBadge status={ord.paymentStatus} />
                    </td>
                    <td className="px-4 py-3.5">
                      <OnboardingStatusBadge status={ord.onboardingStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedOrder(ord)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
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
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        variant="fullscreen"
        title={`Order ${selectedOrder?.orderNumber ?? ''}`}
        description={selectedOrder?.serviceName}
      >
        {selectedOrder && (
          <div className="space-y-5 text-xs">
            <div className="grid gap-3 border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Customer</p>
                <p className="font-semibold text-navy-900">{selectedOrder.customerName}</p>
                <p className="text-slate-600">{selectedOrder.customerEmail}</p>
              </div>
              <div>
                <p className="text-slate-500">Company</p>
                <p className="font-semibold text-navy-900">{selectedOrder.companyName}</p>
              </div>
              <div>
                <p className="text-slate-500">Payment Provider</p>
                <p className="font-semibold uppercase text-navy-900">
                  {selectedOrder.paymentProvider}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Onboarding Session</p>
                <p className="font-mono text-navy-900">
                  {selectedOrder.onboardingSessionId || 'Not initialized'}
                </p>
              </div>
            </div>

            <div className="border border-slate-200 p-4 space-y-2">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  {formatCurrency(selectedOrder.subtotal, selectedOrder.currency)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Applicable Taxes</span>
                <span className="tabular-nums">
                  {formatCurrency(selectedOrder.taxAmount, selectedOrder.currency)}
                </span>
              </div>
              {Boolean(selectedOrder.discount) && (
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span>{formatCurrency(selectedOrder.discount ?? 0, selectedOrder.currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2 font-display text-sm font-bold text-navy-900">
                <span>Final Payable Amount</span>
                <span className="tabular-nums">
                  {formatCurrency(selectedOrder.finalPayableAmount, selectedOrder.currency)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
