import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Eye, Search, Receipt } from 'lucide-react';
import { InvoiceBuilder } from '@/components/invoice/InvoiceBuilder';
import { invoiceService } from '@/services/invoice.service';
import { adminService } from '@/services/admin.service';
import { TableSkeleton } from '@/components/common/SkeletonLoader';
import { EmptyState, ErrorState } from '@/components/common/StateFeedback';
import { OnboardingStatusBadge, PaymentStatusBadge } from '@/components/common/StatusBadge';
import { PaginationControls } from '@/components/dashboard/PaginationControls';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatDate } from '@/utils/formatters';
import type { CustomerRecord } from '@/types/domain.types';

export const AdminCustomersPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [draftInvoiceId, setDraftInvoiceId] = useState<string | undefined>();
  const invoiceHistory = useQuery({
    queryKey: ['customer-invoices', selectedCustomer?.id],
    queryFn: () => invoiceService.getCustomerInvoices(selectedCustomer!.id),
    enabled: Boolean(selectedCustomer),
  });
  const customerNumber = selectedCustomer && 'customerNumber' in selectedCustomer &&
    typeof selectedCustomer.customerNumber === 'number' ? selectedCustomer.customerNumber : null;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-customers', search, statusFilter, page],
    queryFn: () =>
      adminService.getCustomers({
        search,
        status: statusFilter,
        page,
        pageSize: 6,
      }),
  });

  const { data: onboardingList } = useQuery({
    queryKey: ['admin-onboarding-all'],
    queryFn: () => adminService.getOnboardingRecords({ page: 1, pageSize: 50 }),
    enabled: Boolean(selectedCustomer),
  });

  const { data: ordersList } = useQuery({
    queryKey: ['admin-orders-all'],
    queryFn: () => adminService.getOrders({ page: 1, pageSize: 50 }),
    enabled: Boolean(selectedCustomer),
  });

  const sortedItems = [...(data?.items ?? [])].sort((a, b) =>
    sortOrder === 'desc' ? b.totalSpent - a.totalSpent : a.totalSpent - b.totalSpent
  );

  const customerOrders =
    ordersList?.items.filter((o) => o.customerId === selectedCustomer?.id) ?? [];
  const customerOnboarding = onboardingList?.items.find(
    (s) => s.customerId === selectedCustomer?.id
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">Customer Management</h1>
          <p className="mt-1 text-xs text-slate-600">
            Inspect client profiles, order totals, verified payment status, and onboarding progress.
          </p>
        </div>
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
            placeholder="Search by name, email, or company..."
            aria-label="Search customers"
            className="w-full rounded-sm border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-corporate-blue focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by onboarding status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-navy-900"
        >
          <option value="all">All Onboarding Statuses</option>
          <option value="completed">Completed</option>
          <option value="in_progress">In Progress</option>
          <option value="not_started">Not Started</option>
        </select>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
        >
          Sort by Spend ({sortOrder === 'desc' ? 'High–Low' : 'Low–High'})
        </Button>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : 'Unable to load customers.'}
          onRetry={() => refetch()}
        />
      ) : sortedItems.length === 0 ? (
        <EmptyState
          title="No matching customers"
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
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Total Spent</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Onboarding</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedItems.map((customer) => (
                  <tr key={customer.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-navy-900">{customer.fullName}</p>
                      <p className="text-slate-500">{customer.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{customer.companyName}</td>
                    <td className="px-4 py-3.5 tabular-nums">{customer.totalOrders}</td>
                    <td className="px-4 py-3.5 font-semibold text-navy-900 tabular-nums">
                      {formatCurrency(customer.totalSpent, customer.currency)}
                    </td>
                    <td className="px-4 py-3.5">
                      <PaymentStatusBadge status={customer.latestPaymentStatus} />
                    </td>
                    <td className="px-4 py-3.5">
                      <OnboardingStatusBadge status={customer.onboardingStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => { setBuilderOpen(false); setDraftInvoiceId(undefined); setSelectedCustomer(customer); }}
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
          {data?.meta && <PaginationControls meta={data.meta} onPageChange={setPage} />}
        </div>
      )}

      <Modal
        open={Boolean(selectedCustomer)}
        onClose={() => { setBuilderOpen(false); setDraftInvoiceId(undefined); setSelectedCustomer(null); }}
        variant="drawer"
        title={selectedCustomer?.fullName ?? ''}
        description={selectedCustomer?.companyName}
      >
        {selectedCustomer && (
          <div className="space-y-6 text-sm">
            <div className="grid gap-3 border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Email</p>
                <p className="font-semibold text-navy-900">{selectedCustomer.email}</p>
              </div>
              <div>
                <p className="text-slate-500">Phone</p>
                <p className="font-semibold text-navy-900">{selectedCustomer.phone}</p>
              </div>
              <div>
                <p className="text-slate-500">Registered</p>
                <p className="font-semibold text-navy-900">{formatDate(selectedCustomer.createdAt)}</p>
              </div>
              <div>
                <p className="text-slate-500">Onboarding Status</p>
                <div className="mt-1">
                  <OnboardingStatusBadge status={selectedCustomer.onboardingStatus} />
                </div>
              </div>
            </div>

            <section className="space-y-3 border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-navy-900">Customer Invoices</h3>
                {!builderOpen && (
                  <Button type="button" size="sm" onClick={() => { setDraftInvoiceId(undefined); setBuilderOpen(true); }}>
                    <Receipt className="h-4 w-4" /> Generate Invoice
                  </Button>
                )}
              </div>
              {builderOpen && (
                <InvoiceBuilder
                  key={`${selectedCustomer.id}:${draftInvoiceId ?? 'new'}`}
                  customerId={selectedCustomer.id}
                  customerNumber={customerNumber}
                  customerName={selectedCustomer.fullName}
                  draftInvoiceId={draftInvoiceId}
                  onInvoiceChanged={() => { void invoiceHistory.refetch(); }}
                />
              )}
              {invoiceHistory.isLoading ? (
                <p className="text-xs text-slate-500">Loading invoices...</p>
              ) : invoiceHistory.isError ? (
                <div className="space-y-2">
                  <p className="text-xs text-red-700">Unable to load invoice history.</p>
                  <Button type="button" variant="outline" size="sm" onClick={() => { void invoiceHistory.refetch(); }}>Retry</Button>
                </div>
              ) : (invoiceHistory.data ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">No invoices recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200">
                  {(invoiceHistory.data ?? []).map(inv => (
                    <div key={inv.id} className="space-y-1 p-3 text-xs">
                      <p className="break-all font-semibold text-navy-900">{inv.invoiceNumber}</p>
                      <p>{inv.currency} {Number(inv.totalAmount).toFixed(2)} · {inv.paymentExpired ? 'Payment link expired' : inv.status}</p>
                      <p className="text-slate-500">{inv.source === 'DIRECT_CALL' ? 'Direct call' : 'Support session'}</p>
                      {inv.publicTokenExpiresAt && <p className="text-slate-500">Deadline: {new Date(inv.publicTokenExpiresAt).toLocaleString()}</p>}
                      {!builderOpen && inv.source === 'DIRECT_CALL' && inv.status === 'DRAFT' && (
                        <Button type="button" variant="outline" size="sm" onClick={() => { setDraftInvoiceId(inv.id); setBuilderOpen(true); }}>Open draft</Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {builderOpen && <p className="text-xs text-slate-500">Copy the published link before closing this customer drawer. Unpublished drafts can be reopened from invoice history.</p>}
            </section>

            <div>
              <h3 className="font-display text-sm font-bold text-navy-900">
                Purchased Services &amp; Orders
              </h3>
              {customerOrders.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No orders recorded yet.</p>
              ) : (
                <div className="mt-2 divide-y divide-slate-100 border border-slate-200">
                  {customerOrders.map((ord) => (
                    <div key={ord.id} className="flex items-center justify-between p-3 text-xs">
                      <div>
                        <p className="font-semibold text-navy-900">{ord.serviceName}</p>
                        <p className="font-mono text-slate-500">{ord.orderNumber}</p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="font-semibold tabular-nums">
                          {formatCurrency(ord.finalPayableAmount, ord.currency)}
                        </p>
                        <PaymentStatusBadge status={ord.paymentStatus} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-display text-sm font-bold text-navy-900">
                Five-Question Onboarding Responses
              </h3>
              {!customerOnboarding || customerOnboarding.answers.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No onboarding answers submitted for this customer yet.
                </p>
              ) : (
                <div className="mt-2 space-y-3">
                  {customerOnboarding.answers.map((ans) => (
                    <div key={ans.questionId} className="border border-slate-200 p-3 text-xs">
                      <p className="font-semibold text-navy-900">
                        {ans.questionOrder}. {ans.questionPrompt}
                      </p>
                      <p className="mt-1 text-slate-700">{ans.answer}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
