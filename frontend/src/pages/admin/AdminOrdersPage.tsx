import React, { useState } from 'react';
import { InvoiceInspection } from '@/components/invoice/InvoiceInspection';
import { env } from '@/config/env';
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
      <div className="rounded-3xl border border-indigo-100 bg-gradient-to-r from-white via-indigo-50/70 to-blue-50 px-6 py-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Finance workspace</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-navy-900">Orders &amp; Invoices</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review service orders, invoice totals, payment verification, and customer billing details.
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
            placeholder="Search by order number, customer, or service..."
            aria-label="Search orders"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <select
          aria-label="Filter orders by payment status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-navy-900 shadow-sm focus:border-indigo-500 focus:outline-none"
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
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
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
          <div className="mx-auto w-full max-w-5xl space-y-5 py-2 text-sm">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-blue-900 px-5 py-6 text-white sm:px-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Service order</p><h2 className="mt-1 break-all font-mono text-sm font-bold !text-white sm:text-base">{selectedOrder.orderNumber}</h2><p className="mt-2 text-sm text-indigo-100">{selectedOrder.serviceName}</p></div>
                  <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3"><p className="text-xs text-indigo-100">Total payable</p><p className="mt-1 font-display text-2xl font-bold tabular-nums">{formatCurrency(selectedOrder.finalPayableAmount, selectedOrder.currency)}</p></div>
                </div>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Customer</p>
                <p className="font-semibold text-navy-900">{selectedOrder.customerName}</p>
                <p className="text-slate-600">{selectedOrder.customerEmail}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Company</p>
                <p className="font-semibold text-navy-900">{selectedOrder.companyName}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Payment Provider</p>
                <p className="font-semibold uppercase text-navy-900">
                  {selectedOrder.paymentProvider}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Onboarding Session</p>
                <p className="font-mono text-navy-900">
                  {selectedOrder.onboardingSessionId || 'Not initialized'}
                </p>
              </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-4 font-display text-base font-bold text-navy-900">Order summary</h3>
              <div className="space-y-3 text-sm">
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
            </section>
            <section>
              <h3 className="mb-3 font-display text-base font-bold text-navy-900">Invoice &amp; service items</h3>
              {env.useMockApi ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="grid grid-cols-[1fr_auto] gap-4 bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500"><span>Service</span><span>Amount</span></div>
                  <div className="grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-4"><div><p className="font-semibold text-slate-800">{selectedOrder.serviceName}</p><p className="mt-1 break-all font-mono text-xs font-semibold text-indigo-700">Invoice {selectedOrder.orderNumber}</p></div><p className="font-display text-lg font-bold tabular-nums text-indigo-900">{formatCurrency(selectedOrder.finalPayableAmount, selectedOrder.currency)}</p></div>
                </div>
              ) : <InvoiceInspection invoiceId={selectedOrder.id} />}
            </section>
          </div>
        )}
      </Modal>
    </div>
  );
};
