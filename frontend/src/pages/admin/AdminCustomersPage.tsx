import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Eye, Pencil, Search, X, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '@/services/admin.service';
import { apiClient } from '@/services/api';
import { env } from '@/config/env';
import { useAppStore } from '@/store/useAppStore';
import { TableSkeleton } from '@/components/common/SkeletonLoader';
import { EmptyState, ErrorState } from '@/components/common/StateFeedback';
import { OnboardingStatusBadge, PaymentStatusBadge } from '@/components/common/StatusBadge';
import { PaginationControls } from '@/components/dashboard/PaginationControls';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { InvoiceBuilder } from '@/components/invoice/InvoiceBuilder';
import { invoiceService } from '@/services/invoice.service';
import { CustomerInvoiceHistory } from '@/components/invoice/CustomerInvoiceHistory';
import type { CustomerRecord } from '@/types/domain.types';

export const AdminCustomersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const adminUser = useAppStore((s) => s.adminUser);
  const isAdmin = adminUser?.backendRole === 'ADMIN' || adminUser?.role === 'super_admin';
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [draftInvoiceId, setDraftInvoiceId] = useState<string | undefined>();
  const invoiceHistory = useQuery({
    queryKey: ['customer-invoices', selectedCustomer?.id],
    queryFn: () => invoiceService.getCustomerInvoices(selectedCustomer!.id),
    enabled: Boolean(selectedCustomer) && !env.useMockApi,
  });
  const customerNumber = selectedCustomer && 'customerNumber' in selectedCustomer &&
    typeof selectedCustomer.customerNumber === 'number' ? selectedCustomer.customerNumber : null;
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const updateCustomerMutation = useMutation({
    mutationFn: async (payload: { id: string; name: string; email: string; phone: string }) => {
      if (env.useMockApi) throw new Error('Customer editing requires the live backend.');
      if (!isAdmin) throw new Error('Administrator access required.');
      const original = editingCustomer;
      if (!original || original.id !== payload.id) throw new Error('Customer selection changed.');
      const patch: Partial<{ name: string; email: string; phone: string }> = {};
      if (payload.name !== original.fullName) patch.name = payload.name;
      if (payload.email !== (original.email ?? '')) patch.email = payload.email;
      if (payload.phone !== (original.phone ?? '')) patch.phone = payload.phone;
      if (Object.keys(patch).length === 0) throw new Error('No changes to save.');
      await apiClient.patch(`/admin/customers/${encodeURIComponent(payload.id)}`, patch);
      return payload;
    },
    onSuccess: async (saved) => {
      toast.success('Customer record updated.');
      if (selectedCustomer?.id === saved.id) {
        setSelectedCustomer({
          ...selectedCustomer,
          fullName: saved.name,
          email: saved.email,
          phone: saved.phone,
        });
      }
      setEditingCustomer(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to update customer.');
    },
  });

  const openEditModal = (customer: CustomerRecord) => {
    setEditingCustomer(customer);
    setEditName(customer.fullName);
    setEditEmail(customer.email ?? '');
    setEditPhone(customer.phone ?? '');
  };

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

  const customers = data?.items ?? [];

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

      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : 'Unable to load customers.'}
          onRetry={() => refetch()}
        />
      ) : customers.length === 0 ? (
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
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Onboarding</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-navy-900">{customer.fullName}</p>
                      <p className="text-slate-500">{customer.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{customer.companyName}</td>
                    <td className="px-4 py-3.5 tabular-nums">{customer.totalOrders}</td>
                    <td className="px-4 py-3.5">
                      <PaymentStatusBadge status={customer.latestPaymentStatus} />
                    </td>
                    <td className="px-4 py-3.5">
                      <OnboardingStatusBadge status={customer.onboardingStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {isAdmin && !env.useMockApi && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(customer)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => { setBuilderOpen(false); setDraftInvoiceId(undefined); setSelectedCustomer(customer); }}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data?.meta && <PaginationControls meta={data.meta} onPageChange={setPage} />}
        </div>
      )}

      {selectedCustomer && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label={`Customer profile: ${selectedCustomer.fullName}`}
          className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F4F6FA]"
        >
          <header className="shrink-0 border-b border-[#E8EDF4] bg-white px-5 py-4 sm:px-8">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => { setBuilderOpen(false); setDraftInvoiceId(undefined); setSelectedCustomer(null); }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-100"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to Customers</span>
                </button>

                <div className="border-l border-slate-200 pl-3">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    {selectedCustomer.fullName}
                  </h2>
                  <p className="text-xs text-slate-500">{selectedCustomer.companyName}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <OnboardingStatusBadge status={selectedCustomer.onboardingStatus} />
                <PaymentStatusBadge status={selectedCustomer.latestPaymentStatus} />
                <button
                  type="button"
                  onClick={() => { setBuilderOpen(false); setDraftInvoiceId(undefined); setSelectedCustomer(null); }}
                  aria-label="Close customer details"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-300 hover:text-[#0F172A]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
            <div className="mx-auto max-w-7xl space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Email Address
                  </p>
                  <p className="mt-1.5 truncate text-sm font-bold text-[#0F172A]">
                    {selectedCustomer.email}
                  </p>
                </div>
                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Phone Number
                  </p>
                  <p className="mt-1.5 text-sm font-bold text-[#0F172A]">
                    {selectedCustomer.phone}
                  </p>
                </div>
                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Registered Date
                  </p>
                  <p className="mt-1.5 text-sm font-bold text-[#0F172A]">
                    {formatDate(selectedCustomer.createdAt)}
                  </p>
                </div>
              </div>

              <CustomerInvoiceHistory key={selectedCustomer.id} customer={selectedCustomer} portal={isAdmin ? 'admin' : 'agent'} />

            <section className="space-y-4 rounded-[20px] border border-[#E8EDF4] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-navy-900">Direct-call Invoices</h3>
                {!builderOpen && !env.useMockApi && isAdmin && (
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
              ) : (invoiceHistory.data ?? []).filter(inv => inv.source === 'DIRECT_CALL').length === 0 ? (
                <p className="text-xs text-slate-500">No direct-call invoices recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200">
                  {(invoiceHistory.data ?? []).filter(inv => inv.source === 'DIRECT_CALL').map(inv => (
                    <div key={inv.id} className="space-y-1 p-3 text-xs">
                      <p className="break-all font-semibold text-navy-900">{inv.invoiceNumber}</p>
                      <p>{inv.currency} {Number(inv.totalAmount).toFixed(2)} · {inv.paymentExpired ? 'Payment link expired' : inv.status}</p>
                      <p className="text-slate-500">{inv.source === 'DIRECT_CALL' ? 'Direct call' : 'Support session'}</p>
                      {(inv.expiresAt ?? inv.publicTokenExpiresAt) && <p className="text-slate-500">Deadline: {new Date((inv.expiresAt ?? inv.publicTokenExpiresAt)!).toLocaleString()}</p>}
                      {!builderOpen && !env.useMockApi && inv.source === 'DIRECT_CALL' && inv.status === 'DRAFT' && (
                        <Button type="button" variant="outline" size="sm" onClick={() => { setDraftInvoiceId(inv.id); setBuilderOpen(true); }}>Open draft</Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {builderOpen && <p className="text-xs text-slate-500">Copy the published link before closing this customer profile. Unpublished drafts can be reopened from invoice history.</p>}
            </section>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    Purchased Services &amp; Orders
                  </h3>
                  {customerOrders.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">No orders recorded yet.</p>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-100">
                      {customerOrders.map((ord) => (
                        <div key={ord.id} className="flex items-center justify-between py-3.5 text-xs">
                          <div>
                            <p className="font-semibold text-[#0F172A]">{ord.serviceName}</p>
                            <p className="font-mono text-slate-500">{ord.orderNumber}</p>
                          </div>
                          <div className="space-y-1 text-right">
                            <p className="font-semibold text-[#0F172A] tabular-nums">
                              {formatCurrency(ord.finalPayableAmount, ord.currency)}
                            </p>
                            <PaymentStatusBadge status={ord.paymentStatus} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    Five-Question Onboarding Responses
                  </h3>
                  {!customerOnboarding || customerOnboarding.answers.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      No onboarding answers submitted for this customer yet.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {customerOnboarding.answers.map((ans) => (
                        <div
                          key={ans.questionId}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
                        >
                          <p className="font-semibold text-[#0F172A]">
                            {ans.questionOrder}. {ans.questionPrompt}
                          </p>
                          <p className="mt-1.5 text-slate-700">{ans.answer}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {editingCustomer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit customer profile"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[22px] border border-[#E8EDF4] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                Edit Customer Profile
              </h2>
              <button
                type="button"
                disabled={updateCustomerMutation.isPending}
                  onClick={() => setEditingCustomer(null)}
                className="rounded-full border border-slate-200 p-1.5 text-slate-400 hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                updateCustomerMutation.mutate({
                  id: editingCustomer.id,
                  name: editName.trim(),
                  email: editEmail.trim(),
                  phone: editPhone.trim(),
                });
              }}
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
                <input
                  type="text"
                  maxLength={25}
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  disabled={updateCustomerMutation.isPending}
                  onClick={() => setEditingCustomer(null)}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateCustomerMutation.isPending}
                  className="rounded-full bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {updateCustomerMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
