import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  Headphones,
  Pencil,
  Search,
  RefreshCw,
  UserPlus,
  Users,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { AgentSupportPanel } from '@/components/support/AgentSupportPanel';
import { InvoiceBuilder } from '@/components/invoice/InvoiceBuilder';
import { SupportAnalyticsCharts } from '@/components/dashboard/SupportAnalyticsCharts';
import {
  type StaffMember,
} from '@/components/dashboard/AdminDispatchRoster';
import { apiClient, getStoredAdminToken } from '@/services/api';
import { formatCurrency } from '@/utils/formatters';
import { useAppStore } from '@/store/useAppStore';

interface SupportSession {
  id: string;
  status: string;
  category: string;
  issue: string;
  mode: string;
  diagnosis: string | null;
  createdAt: string;
  closedAt?: string | null;
  closedBy?: { id: string; name: string } | null;
  agent?: {
    id: string;
    name: string;
    email?: string;
  } | null;
  superTechnician?: {
    id: string;
    name: string;
    email?: string;
  } | null;
  customer: {
    id?: string;
    customerNumber: number;
    name?: string;
    email?: string;
    phone?: string;
  };
  invoices?: Array<{
    id: string;
    invoiceNumber: string;
    status: string;
    totalAmount: string | number;
    currency: string;
    paidAt?: string | null;
    createdAt: string;
  }>;
}

interface DashboardMetrics {
  completedProjects: number;
  earnings: Array<{ currency: string; amount: number }>;
}

interface AdminDashboardPayload {
  metrics?: DashboardMetrics;
  queue: SupportSession[];
  sessions: SupportSession[];
  technicians: StaffMember[];
}


async function getAssignedSessions(): Promise<SupportSession[]> {
  const { data } = await apiClient.get('/agent/sessions');
  return data.data;
}

async function getAdminOverview(): Promise<AdminDashboardPayload> {
  const { data } = await apiClient.get('/admin/dashboard');
  return data.data;
}

async function closeSupportSession(sessionId: string): Promise<void> {
  await apiClient.patch(`/agent/close/${sessionId}`);
}

export const AdminDashboardPage: React.FC = () => {
  const queryClient = useQueryClient();
  const adminUser = useAppStore((s) => s.adminUser);
  const [selectedSession, setSelectedSession] = useState<SupportSession | null>(null);
  const [assigneeBySession, setAssigneeBySession] = useState<Record<string, string>>({});
  const [superAssigneeBySession, setSuperAssigneeBySession] = useState<Record<string, string>>({});
  const [editingSession, setEditingSession] = useState<SupportSession | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editIssue, setEditIssue] = useState('');
  const [editDiagnosis, setEditDiagnosis] = useState('');
  const [editAgentId, setEditAgentId] = useState('');
  const [caseSearch, setCaseSearch] = useState('');
  const [caseStatus, setCaseStatus] = useState('all');
  const [caseLimit, setCaseLimit] = useState(20);

  const isAdmin =
    adminUser?.backendRole === 'ADMIN' || adminUser?.role === 'super_admin';
  const isSuperTech =
    adminUser?.backendRole === 'SUPER_TECHNICIAN' ||
    adminUser?.role === 'operations_manager';

  const adminQuery = useQuery({
  queryKey: ['admin-dispatch-overview', adminUser?.id],
  queryFn: getAdminOverview,
  enabled: isAdmin && Boolean(adminUser),
  refetchInterval: 4000,
  refetchOnWindowFocus: true,
  retry: false,
});

const sessionsQuery = useQuery({
  queryKey: ['employee-assigned-sessions', adminUser?.id],
  queryFn: getAssignedSessions,
  enabled: !isAdmin && Boolean(adminUser),
  refetchInterval: 4000,
  refetchOnWindowFocus: true,
  retry: false,
});

const employeeMetricsQuery = useQuery({
  queryKey: ['employee-dashboard-metrics', adminUser?.id],
  queryFn: async (): Promise<DashboardMetrics> => {
    const { data } = await apiClient.get('/agent/metrics');
    return data.data;
  },
  enabled: !isAdmin && Boolean(adminUser),
  refetchInterval: 4000,
  retry: false,
});

// Only Admin receives the pending customer queue.

const queue = isAdmin
  ? adminQuery.data?.queue ?? []
  : [];

const sessions = isAdmin
  ? adminQuery.data?.sessions ?? []
  : sessionsQuery.data ?? [];

const roster = isAdmin
  ? adminQuery.data?.technicians ?? []
  : [];

// Employees must have remaining capacity.

const technicianOptions = roster.filter(
  (member) =>
    member.role === 'AGENT' &&
    member.active &&
    member.activeCallCount < member.maxConcurrentCalls
);

// Super Technicians must also have remaining capacity.

const superTechOptions = roster.filter(
  (member) =>
    member.role === 'SUPER_TECHNICIAN' &&
    member.active &&
    member.activeCallCount < member.maxConcurrentCalls
);

  const activeSessions = sessions.filter((session) => session.status === 'ACTIVE');
  const activeSuperTechAssignments = activeSessions.filter(
    (session) => Boolean(session.superTechnician?.id)
  );
  const closedSessions = sessions.filter((session) => session.status === 'CLOSED');
  const metrics = isAdmin ? adminQuery.data?.metrics : employeeMetricsQuery.data;
  const completedProjects = metrics?.completedProjects;
  const earnings = metrics?.earnings ?? [];
  const normalizedCaseSearch = caseSearch.trim().toLowerCase();
  const matchingCases = sessions.filter((session) => {
    const matchesStatus = caseStatus === 'all' || session.status === caseStatus;
    const searchable = [
      session.customer.customerNumber, session.customer.name, session.customer.email,
      session.issue, session.diagnosis, session.agent?.name,
      session.superTechnician?.name, session.closedBy?.name,
    ].join(' ').toLowerCase();
    return matchesStatus && searchable.includes(normalizedCaseSearch.replace(/^#/, ''));
  });

  const isLoading = isAdmin
  ? adminQuery.isLoading
  : sessionsQuery.isLoading;

const isError = isAdmin
  ? adminQuery.isError
  : sessionsQuery.isError;

const isFetching = isAdmin
  ? adminQuery.isFetching
  : sessionsQuery.isFetching;

const errorMessage = isAdmin
  ? adminQuery.error?.message
  : sessionsQuery.error?.message;

  const invalidateAll = async () => {

  await Promise.all([

    queryClient.invalidateQueries({
      queryKey: ['admin-dispatch-overview'],
    }),

    queryClient.invalidateQueries({
      queryKey: ['employee-assigned-sessions'],
    }),

    queryClient.invalidateQueries({
      queryKey: ['employee-dashboard-metrics'],
    }),
    queryClient.invalidateQueries({
      queryKey: ['admin-customers'],
    }),
    queryClient.invalidateQueries({
      queryKey: ['admin-notifications'],
    }),

  ]);

};

  const adminAssignMutation = useMutation({

  mutationFn: async (payload: {

    sessionId: string;
    agentId?: string;
    superTechnicianId?: string;

  }) => {

    const { data } = await apiClient.post(

      `/admin/sessions/${payload.sessionId}/assign`,

      {
        agentId: payload.agentId,
        superTechnicianId: payload.superTechnicianId,
      }

    );

    return data.data as SupportSession;

  },

  onSuccess: async (updated) => {

    toast.success(
      `Customer #${updated.customer.customerNumber} assigned successfully.`
    );

    if (selectedSession?.id === updated.id) {
      setSelectedSession(updated);
    }

    if (editingSession?.id === updated.id) setEditingSession(updated);
    await invalidateAll();

  },

  onError: (err) => {

    toast.error(
      err instanceof Error
        ? err.message
        : 'Unable to assign employee.'
    );

  },

});

  const closeMutation = useMutation({
    mutationFn: closeSupportSession,
    onSuccess: async () => {
      toast.success('Support session marked completed.');
      setSelectedSession(null);
      await invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to close session.');
    },
  });

  const editSessionMutation = useMutation({
    mutationFn: async (payload: {
      sessionId: string;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      issue?: string;
      diagnosis?: string;
    }) => {
      const { data } = await apiClient.patch(`/agent/sessions/${payload.sessionId}/edit`, {
        customerName: payload.customerName,
        customerEmail: payload.customerEmail,
        customerPhone: payload.customerPhone,
        issue: payload.issue,
        diagnosis: payload.diagnosis,
      });

      return data.data as SupportSession;
    },
    onSuccess: async (updated) => {
      if (selectedSession?.id === updated.id) setSelectedSession(updated);
      toast.success('Customer & resolution details updated.');
      setEditingSession(null);
      await invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to save edits.');
    },
  });

  const openEditSession = (session: SupportSession) => {
    setEditingSession(session);
    setEditName(session.customer.name ?? '');
    setEditEmail(session.customer.email ?? '');
    setEditPhone(session.customer.phone ?? '');
    setEditIssue(session.issue ?? '');
    setEditDiagnosis(session.diagnosis ?? '');
    setEditAgentId(session.agent?.id ?? '');
  };

  const totalWorkload = queue.length + sessions.length;
  const uniqueCustomers = new Set(sessions.map((s) => s.customer.customerNumber)).size;
  const diagnosedActive = activeSessions.filter((s) => Boolean(s.diagnosis?.trim())).length;
  const pendingShare =
    totalWorkload > 0 ? Math.round((queue.length / totalWorkload) * 100) : 0;
  const activeDiagnosisRate =
    activeSessions.length > 0
      ? Math.round((diagnosedActive / activeSessions.length) * 100)
      : 0;
  const assignedLoadShare =
    totalWorkload > 0 ? Math.round((sessions.length / totalWorkload) * 100) : 0;
  const completionRate =
    sessions.length > 0 ? Math.round((closedSessions.length / sessions.length) * 100) : 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const cardTrends = Array.from({ length: 7 }, (_, index) => {
    const start = new Date(today);
    start.setDate(today.getDate() - 6 + index);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    const isInDay = (timestamp?: string | null) => {
      const time = timestamp ? Date.parse(timestamp) : NaN;
      return time >= +start && time < +end;
    };
    return [
      closedSessions.filter((session) => isInDay(session.closedAt)).length,
      sessions.flatMap((session) => session.invoices ?? []).filter((invoice) => invoice.status === 'PAID' && isInDay(invoice.paidAt)).length,
      activeSessions.filter((session) => isInDay(session.createdAt)).length,
      isAdmin ? queue.filter((session) => isInDay(session.createdAt)).length
        : new Set(sessions.filter((session) => isInDay(session.createdAt)).map((session) => session.customer.customerNumber)).size,
    ];
  });
  const trendColors = ['#00b9e5', '#c653d9', '#29ae6a', '#e89e23'];
  const trendLabels = ['Completed cases', 'Paid invoices in loaded cases', 'Opened cases still active', isAdmin ? 'Opened cases still pending' : 'Customers with cases opened'];

  const statistics = [
    {
      code: '01',
      eyebrow: 'Projects Delivered',
      title: 'Completed Projects',
      caption: isAdmin ? 'Closed support cases across the team' : 'Support cases you completed',
      value: completedProjects ?? '—',
      icon: CheckCircle2,
      accentBar: 'bg-[#059669]',
      iconBox: 'border-emerald-200 bg-emerald-50 text-[#059669]',
      pillClass:
        closedSessions.length > 0
          ? 'border-emerald-200 bg-emerald-50 text-[#047857]'
          : 'border-slate-200 bg-slate-50 text-slate-600',
      dotColor: closedSessions.length > 0 ? 'bg-[#059669]' : 'bg-slate-400',
      statusText: closedSessions.length > 0 ? 'Resolved' : 'No Closed Yet',
      footerLabel: 'Completion Rate',
      footerValue: `${completionRate}%`,
      progressPercent: completionRate,
      progressColor: 'bg-[#059669]',
    },
    {
      code: '02',
      eyebrow: 'Earnings & Billing',
      title: 'Total Amount Earned',
      caption: isAdmin ? 'Paid invoices across support cases' : 'Paid invoices from cases assigned to you',
      value: !metrics ? '—' : earnings.length ? earnings.map(({ amount, currency }) => (
        <span key={currency} className="block text-lg">{formatCurrency(amount, currency)} <small className="text-xs">{currency}</small></span>
      )) : '0',
      icon: DollarSign,
      accentBar: 'bg-[#2563EB]',
      iconBox: 'border-blue-200 bg-blue-50 text-[#2563EB]',
      pillClass:
        earnings.length > 0
          ? 'border-blue-200 bg-blue-50 text-[#1D4ED8]'
          : 'border-slate-200 bg-slate-50 text-slate-600',
      dotColor: earnings.length > 0 ? 'bg-[#2563EB]' : 'bg-slate-400',
      statusText: earnings.length > 0 ? 'Paid' : 'No paid invoices',
      footerLabel: 'Diagnosed',
      footerValue: `${diagnosedActive}/${activeSessions.length} (${activeDiagnosisRate}%)`,
      progressPercent: activeDiagnosisRate,
      progressColor: 'bg-[#2563EB]',
    },
    {
      code: '03',
      eyebrow: 'Live Workspace',
      title: 'Active Sessions',
      caption: isAdmin ? 'All active support sessions' : 'Your active assigned calls',
      value: activeSessions.length,
      icon: Headphones,
      accentBar: 'bg-[#6366F1]',
      iconBox: 'border-indigo-200 bg-indigo-50 text-[#4F46E5]',
      pillClass:
        activeSessions.length > 0
          ? 'border-indigo-200 bg-indigo-50 text-[#4338CA]'
          : 'border-slate-200 bg-slate-50 text-slate-600',
      dotColor: activeSessions.length > 0 ? 'bg-[#4F46E5]' : 'bg-slate-400',
      statusText: activeSessions.length > 0 ? 'Live Now' : 'Standby',
      footerLabel: 'Handled Load',
      footerValue: `${sessions.length} ${sessions.length === 1 ? 'Ticket' : 'Tickets'}`,
      progressPercent: assignedLoadShare,
      progressColor: 'bg-[#4F46E5]',
    },
    isAdmin
      ? {
          code: '04',
          eyebrow: 'Intake Queue',
          title: 'Pending Queue',
          caption: 'Awaiting administrator assignment',
          value: queue.length,
          icon: Clock,
          accentBar: 'bg-[#D97706]',
          iconBox: 'border-amber-200 bg-amber-50 text-[#D97706]',
          pillClass:
            queue.length > 0
              ? 'border-amber-200 bg-amber-50 text-[#B45309]'
              : 'border-slate-200 bg-slate-50 text-slate-600',
          dotColor: queue.length > 0 ? 'bg-[#D97706]' : 'bg-slate-400',
          statusText: queue.length > 0 ? 'Action Needed' : 'Queue Clear',
          footerLabel: 'Queue Share',
          footerValue: `${pendingShare}%`,
          progressPercent: pendingShare,
          progressColor: 'bg-[#D97706]',
        }
      : {
          code: '04',
          eyebrow: 'Client Portfolio',
          title: 'Assigned Customers',
          caption: 'Unique customers served',
          value: uniqueCustomers,
          icon: Users,
          accentBar: 'bg-[#D97706]',
          iconBox: 'border-amber-200 bg-amber-50 text-[#D97706]',
          pillClass:
            uniqueCustomers > 0
              ? 'border-amber-200 bg-amber-50 text-[#B45309]'
              : 'border-slate-200 bg-slate-50 text-slate-600',
          dotColor: uniqueCustomers > 0 ? 'bg-[#D97706]' : 'bg-slate-400',
          statusText: uniqueCustomers > 0 ? 'Verified IDs' : 'No Accounts',
          footerLabel: 'Total Handled',
          footerValue: `${sessions.length} Cases`,
          progressPercent: 100,
          progressColor: 'bg-[#D97706]',
        },
  ];

  const portalTitle = isAdmin
    ? 'Admin Dispatch & Operations Dashboard'
    : isSuperTech
      ? 'Super Technician Escalation Portal'
      : 'Employee Support Dashboard';

  const portalSubtitle = isAdmin

  ? 'Review incoming support requests and manually assign available employees.'

  : isSuperTech

    ? 'Manage technical escalations assigned by the administrator.'

    : 'Manage your assigned customer requests, live support sessions, and invoices.';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-5 rounded-[20px] border border-slate-200 bg-gradient-to-br from-white to-blue-50 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-[28px]">
              {portalTitle}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {portalSubtitle}
            </p>
          </div>

          <div className="hidden items-center gap-1 rounded-full border border-[#E8EDF4] bg-white p-1 text-xs font-medium sm:inline-flex">
            <span className="rounded-full bg-[#EFF4FF] px-3 py-1 font-semibold text-[#2563EB]">
              {isAdmin ? 'Admin Portal' : isSuperTech ? 'Super Tech Portal' : 'Employee Portal'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin ? (
            <Link to="/admin/customers" className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-700">
              <Users className="h-3.5 w-3.5" aria-hidden="true" /> Customer records
            </Link>
          ) : (
            <Link to={isSuperTech ? '/super-tech/customers' : '/employee/customers'} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-700">
              <Users className="h-3.5 w-3.5" aria-hidden="true" /> Manage customers
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              if (isAdmin) {
                void adminQuery.refetch();
              } else {
                void sessionsQuery.refetch();
              }
            }}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1E293B]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh Overview</span>
          </button>
        </div>
      </div>

      {/* API ERRORS */}
      {isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage || 'Unable to load support sessions.'}
        </div>
      )}

      {/* VENTO BENTO KPI CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statistics.map((stat, index) => {
          const trend = cardTrends.map((day) => day[index]);
          const peak = Math.max(1, ...trend);
          const Icon = stat.icon;
          const isUnavailable = isLoading || isError;

          return (
            <div
              key={stat.title}
              className="group relative overflow-hidden rounded-xl border border-[#e9eaf2] bg-white p-5 shadow-[0_8px_28px_rgba(36,48,75,0.06)] transition-shadow duration-150 hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${stat.dotColor}`} aria-hidden="true" />
                  <h2 className="text-xs font-semibold text-slate-600">{stat.title}</h2>
                </div>
                {trend.some(Boolean) && !isUnavailable ? (
                  <div role="img" aria-label={trendLabels[index] + ' by day over the last seven days'}
                    title={trendLabels[index] + ' · Last seven days'} className="flex h-8 w-14 shrink-0 items-end justify-end gap-0.5">
                    {trend.map((count, day) => <span key={day} aria-hidden="true" className="w-1.5 rounded-t-sm"
                      style={{ backgroundColor: trendColors[index], height: count ? Math.max(10, count / peak * 100) + '%' : '2px', opacity: count ? 1 : 0.19 }} />)}
                  </div>
                ) : (
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${stat.iconBox}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-baseline justify-between gap-2">
                <p className="font-display text-3xl font-bold tracking-tight text-[#0F172A] tabular-nums sm:text-[34px]">
                  {isUnavailable ? '—' : stat.value}
                </p>

                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${stat.pillClass}`}
                >
                  {isUnavailable ? 'Syncing' : stat.statusText}
                </span>
              </div>

              <p className="mt-1.5 text-[11px] text-slate-400">{stat.caption}</p>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-500">{stat.footerLabel}</span>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {isUnavailable ? '—' : stat.footerValue}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${isUnavailable ? 0 : stat.progressPercent}%`, backgroundColor: trendColors[index] }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!isAdmin && !isSuperTech && (
        <section className="overflow-hidden rounded-[20px] border border-[#DCE5F0] bg-white shadow-[0_8px_28px_rgba(36,48,75,0.05)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-700">
                <Wrench className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#0B1B35]">Super technician assigned to your cases</h2>
                <p className="text-xs text-slate-500">Current specialist assignments for your active customer issues</p>
              </div>
            </div>
            <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
              {activeSuperTechAssignments.length} {activeSuperTechAssignments.length === 1 ? 'assignment' : 'assignments'}
            </span>
          </div>

          {activeSuperTechAssignments.length === 0 ? (
            <p className="px-5 py-6 text-sm text-slate-500 sm:px-6">
              No super technician is assigned to your active cases right now.
            </p>
          ) : (
            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
              {activeSuperTechAssignments.map((session) => {
                const technician = session.superTechnician;
                if (!technician) return null;
                const initials = technician.name
                  .split(/\s+/)
                  .map((part) => part[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <article key={session.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#123B70] text-sm font-bold text-white" aria-hidden="true">
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{technician.name}</p>
                          <p className="truncate text-xs text-slate-500">Super Technician</p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                        Assigned now
                      </span>
                    </div>
                    <div className="mt-4 border-t border-slate-200 pt-3">
                      <p className="text-xs font-semibold text-slate-800">Customer #{session.customer.customerNumber} · {session.category}</p>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">{session.issue}</p>
                      <button
                        type="button"
                        onClick={() => setSelectedSession(session)}
                        className="mt-3 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:underline"
                      >
                        Open assigned case
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* REAL-TIME ANALYTICS TELEMETRY */}
      <SupportAnalyticsCharts queue={queue} sessions={sessions} />

      {/* QUEUE & ACTIVE SESSIONS */}
      <div className={`grid gap-6 lg:items-start ${ isAdmin ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
        {/* PENDING REQUESTS */}
        {/* ADMIN ONLY — PENDING SUPPORT REQUESTS */}

{isAdmin && (

  <section className="rounded-[20px] border border-[#E8EDF4] bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">

    <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">

      <div>

        <h2 className="font-display text-base font-bold text-[#0B1B35]">
          Incoming Support Requests
        </h2>

        <p className="text-xs text-slate-500">
          Review customer queries and manually assign available employees
        </p>

      </div>

      <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
        {queue.length} Pending
      </span>

    </div>

    <div className="p-6">

      {isLoading && (
        <p className="py-8 text-center text-sm text-slate-500">
          Loading support requests...
        </p>
      )}

      {!isLoading && !isError && queue.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 py-10 text-center text-xs text-slate-500">
          No pending support requests.
        </p>
      )}

      <div className="divide-y divide-slate-200">

        {queue.map((session) => {

          const chosenTechId =
            assigneeBySession[session.id] ?? '';

          const validSelection =
            technicianOptions.some(
              tech => tech.id === chosenTechId
            );

          return (

            <div
              key={session.id}
              className="space-y-3 py-4 first:pt-0 last:pb-0"
            >

              <div className="flex flex-wrap items-center gap-2">

                <p className="font-mono text-sm font-bold text-[#0B1B35]">
                  Customer #{session.customer.customerNumber}
                </p>

                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold">
                  {session.category}
                </span>

                <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                  {session.mode?.replaceAll('_', ' ') ||
                    'Awaiting support mode'}
                </span>

              </div>

              <div>

                <p className="text-sm font-semibold text-slate-800">
                  {session.customer.name ?? 'Guest Customer'}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {session.customer.email}
                </p>

                <p className="text-xs text-slate-500">
                  {session.customer.phone}
                </p>

              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">

                <p className="text-[10px] font-bold uppercase text-slate-500">
                  Reported Issue
                </p>

                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  {session.issue}
                </p>

              </div>

              {!session.mode ? (

                <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-700">
                  Customer has not selected a support mode yet.
                </p>

              ) : technicianOptions.length === 0 ? (

                <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-700">
                  No enabled employees have remaining capacity.
                  This request will remain in the queue.
                </p>

              ) : (

                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">

                  <select

                    value={
                      validSelection ? chosenTechId : ''
                    }

                    onChange={(e) =>
                      setAssigneeBySession(previous => ({
                        ...previous,
                        [session.id]: e.target.value,
                      }))
                    }

                    aria-label={`Assign employee for customer ${session.customer.customerNumber}`}

                    className="min-w-[180px] flex-1 rounded border border-slate-300 bg-white px-3 py-2 text-xs"

                  >

                    <option value="">
                      Select an employee
                    </option>

                    {technicianOptions.map(tech => (

                      <option
                        key={tech.id}
                        value={tech.id}
                      >

                        {tech.name} — {tech.activeCallCount}/
                        {tech.maxConcurrentCalls} sessions

                      </option>

                    ))}

                  </select>

                  <button

                    type="button"

                    disabled={
                      adminAssignMutation.isPending ||
                      !validSelection
                    }

                    onClick={() =>

                      adminAssignMutation.mutate({

                        sessionId: session.id,

                        agentId: chosenTechId,

                      })

                    }

                    className="inline-flex items-center gap-2 rounded bg-[#0B1B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"

                  >

                    <UserPlus className="h-3.5 w-3.5" />

                    {adminAssignMutation.isPending &&
                    adminAssignMutation.variables?.sessionId === session.id

                      ? 'Assigning...'

                      : 'Assign Employee'}

                  </button>

                </div>

              )}

            </div>

          );

        })}

      </div>

    </div>

  </section>

)}

        {/* ACTIVE SESSIONS */}
        <section className="rounded-[20px] border border-[#E8EDF4] bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1B35]">
                {isAdmin
                  ? 'All Active Support Sessions'
                  : 'My Assigned Support Sessions'}
              </h2>
              <p className="text-xs text-slate-500">
                {isSuperTech
                  ? 'Technical escalations assigned by Admin'
                  : isAdmin
                    ? 'Monitor assigned customer sessions and manage escalations'
                    : 'Customer requests assigned to you by Admin'}
              </p>
            </div>
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-[#1D4ED8]">
              {activeSessions.length} Active
            </span>
          </div>

          <div className="p-6">
            {!isLoading && !isError && activeSessions.length === 0 && (
              <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 py-10 text-center text-xs text-slate-500">
                No active support sessions.
              </p>
            )}

            <div className="divide-y divide-slate-200">
              {activeSessions.map((session) => {
                  const chosenSuperId =
                    superAssigneeBySession[session.id] ?? '';

                  const validSuperSelection =
                     superTechOptions.some(
                     member => member.id === chosenSuperId
                  );

                return (
                  <div key={session.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-mono text-sm font-bold text-[#0B1B35]">
                            Customer #{session.customer.customerNumber}
                          </p>
                          <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            ACTIVE
                          </span>
                          <span className="rounded-sm border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                            {session.category}
                          </span>
                          {session.superTechnician && (
                            <span className="rounded-sm border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#3730A3]">
                              Super Tech: {session.superTechnician.name}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs font-semibold text-slate-800">
                          {session.customer.name ?? 'Guest Customer'}
                          {session.agent ? ` • Employee: ${session.agent.name}` : ''}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {session.issue}
                        </p>
                      </div>

                      {isSuperTech ? (
                        <button

                          type="button"

                          onClick={() => setSelectedSession(session)}

                          className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1B35] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2563EB]">
                          <Headphones className="h-3.5 w-3.5" />
                          <span>

                            {isAdmin
                              ? 'Inspect Workspace'
                              : isSuperTech
                                ? 'Open Escalated Session'
                                : 'Open Session'}

                          </span>

                          <ArrowUpRight className="h-3.5 w-3.5" />

                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedSession(session)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#0B1B35] bg-[#0B1B35] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-[#1D4ED8] hover:bg-[#1D4ED8]"
                        >
                          <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isAdmin ? 'Inspect Workspace' : 'Open Session'}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {/* ADMIN REASSIGN & ESCALATE TO SUPER TECH CONTROLS */}
                    {/* ADMIN ONLY — TECHNICAL ESCALATION */}

                      {isAdmin && (

                        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">

                          <p className="text-xs font-semibold text-slate-700">
                            Assigned Employee: {session.agent?.name ?? 'Not assigned'}
                          </p>

                          {session.superTechnician ? (

                            <p className="rounded bg-indigo-50 p-2 text-xs font-medium text-indigo-700">
                              Escalated to: {session.superTechnician.name}
                            </p>

                          ) : session.agent && superTechOptions.length > 0 ? (

                            <div className="flex flex-wrap items-center gap-2">

                              <select
                                value={validSuperSelection ? chosenSuperId : ''}
                                onChange={(e) =>
                                  setSuperAssigneeBySession(previous => ({
                                    ...previous,
                                    [session.id]: e.target.value,
                                  }))
                                }
                                aria-label="Select Super Technician"
                                className="min-w-[140px] flex-1 rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                              >

                                <option value="">
                                  Select Super Technician
                                </option>

                                {superTechOptions.map(member => (

                                  <option key={member.id} value={member.id}>

                                    {member.name} ({member.activeCallCount}/
                                    {member.maxConcurrentCalls})

                                  </option>

                                ))}

                              </select>

                              <button
                                type="button"
                                disabled={
                                  adminAssignMutation.isPending ||
                                  !validSuperSelection
                                }
                                onClick={() =>
                                  adminAssignMutation.mutate({
                                    sessionId: session.id,
                                    superTechnicianId: chosenSuperId,
                                  })
                                }
                                className="rounded bg-[#3730A3] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                              >

                                Escalate

                              </button>

                            </div>

                          ) : (

                            <p className="text-xs text-slate-500">
                              No Super Technician available for escalation.
                            </p>

                          )}

                        </div>

                      )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* SELECTED CUSTOMER WORKSPACE — FULL SCREEN OVERLAY */}
      {selectedSession && createPortal(
        <section
          role="dialog"
          aria-modal="true"
          aria-label={`Customer #${selectedSession.customer.customerNumber} Workspace`}
          className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F4F6FA]"
        >
          {/* Sticky Full-Screen Header */}
          <header className="shrink-0 border-b border-[#E8EDF4] bg-white px-5 py-4 sm:px-8">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedSession(null)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-100"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to Dashboard</span>
                </button>

                <div className="border-l border-slate-200 pl-3">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
                    {isSuperTech
                      ? 'Super Technician Multi-Party Call Workspace'
                      : 'Active Customer Support Workspace'}
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Customer #{selectedSession.customer.customerNumber} —{' '}
                    {selectedSession.customer.name ?? 'Guest Customer'}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                  {selectedSession.category}
                </span>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
                  {selectedSession.mode?.replaceAll('_', ' ')}
                </span>
                {selectedSession.status === 'ACTIVE' && (
                  <button
                    type="button"
                    disabled={closeMutation.isPending}
                    onClick={() => closeMutation.mutate(selectedSession.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    {closeMutation.isPending ? 'Closing...' : 'Close Session'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedSession(null)}
                  aria-label="Close workspace"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-300 hover:text-[#0F172A]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </header>

          {/* Scrollable Full-Screen Workspace Content */}
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
            <div className="mx-auto max-w-7xl space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Customer Number
                  </p>
                  <p className="mt-1.5 font-mono text-lg font-bold text-[#0F172A]">
                    #{selectedSession.customer.customerNumber}
                  </p>
                </div>
                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Customer Name
                  </p>
                  <p className="mt-1.5 text-base font-bold text-[#0F172A]">
                    {selectedSession.customer.name ?? 'Guest Customer'}
                  </p>
                  {selectedSession.customer.email && (
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {selectedSession.customer.email}
                    </p>
                  )}
                </div>
                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Service Category
                  </p>
                  <p className="mt-1.5 text-base font-bold text-[#0F172A]">
                    {selectedSession.category}
                  </p>
                </div>
                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Assistance Mode
                  </p>
                  <p className="mt-1.5 text-base font-bold text-[#0F172A]">
                    {selectedSession.mode?.replaceAll('_', ' ')}
                  </p>
                </div>
              </div>

              <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Reported Technical Issue
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#0F172A]">
                  {selectedSession.issue}
                </p>
              </div>

              {!isAdmin && selectedSession.status === 'ACTIVE' && (
                <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-1 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)] overflow-hidden">
                  <AgentSupportPanel
                    key={`rtc-${selectedSession.id}`}
                    sessionId={selectedSession.id}
                    employeeToken={getStoredAdminToken() ?? ''}
                    customerNumber={selectedSession.customer.customerNumber}
                    mode={selectedSession.mode}
                    portalRole={isSuperTech ? 'SUPER_TECHNICIAN' : 'AGENT'}
                    assignedAgentName={selectedSession.agent?.name ?? null}
                  />
                </div>
              )}

              <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-6">
                <h3 className="text-sm font-semibold text-slate-900">Resolution</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                  {selectedSession.diagnosis || 'No resolution recorded.'}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span>Employee · {selectedSession.agent?.name ?? 'Unassigned'}</span>
                  {selectedSession.superTechnician && <span>Super technician · {selectedSession.superTechnician.name}</span>}
                  {selectedSession.closedBy && <span>Closed by · {selectedSession.closedBy.name}</span>}
                  <button type="button" onClick={() => openEditSession(selectedSession)} className="font-semibold text-blue-700 hover:underline">
                    Edit case
                  </button>
                </div>
              </div>

              {!isAdmin && selectedSession.status === 'ACTIVE' && <div className="rounded-[20px] border border-[#E8EDF4] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
                <InvoiceBuilder
                  key={`inv-${selectedSession.id}`}
                  sessionId={selectedSession.id}
                  customerNumber={selectedSession.customer.customerNumber}
                  customerName={selectedSession.customer.name ?? 'Guest Customer'}
                  existingIssue={selectedSession.issue}
                  existingDiagnosis={selectedSession.diagnosis}
                  onInvoiceGenerated={() => void invalidateAll()}
                />
              </div>}
            </div>
          </div>
        </section>,
        document.body,
      )}

      {/* EDIT CUSTOMER, ISSUE, RESOLUTION & EMPLOYEE ASSIGNMENT MODAL */}
      {editingSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit customer and resolution"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-[24px] border border-[#E8EDF4] bg-white p-6 shadow-2xl sm:p-7">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Edit Customer #{editingSession.customer.customerNumber}
                </h2>
                <p className="text-xs text-slate-500">
                  Update customer contact, technical issue, resolution summary
                  {isAdmin ? ', or assigned employee' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSession(null)}
                aria-label="Close edit dialog"
                className="rounded-full border border-slate-200 p-1.5 text-slate-400 hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              className="mt-5 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                editSessionMutation.mutate({
                  sessionId: editingSession.id,
                  customerName: editName.trim() || undefined,
                  customerEmail: editEmail.trim() || undefined,
                  customerPhone: editPhone.trim() || undefined,
                  issue: editIssue.trim() || undefined,
                  diagnosis: editDiagnosis.trim() || undefined,
                });
              }}
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Name</label>
                  <input
                    type="text"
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
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#0F172A]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Technical Issue
                </label>
                <textarea
                  rows={2}
                  value={editIssue}
                  onChange={(e) => setEditIssue(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  How It Was Solved (Resolution / Diagnosis)
                </label>
                <textarea
                  rows={3}
                  value={editDiagnosis}
                  onChange={(e) => setEditDiagnosis(e.target.value)}
                  placeholder="Enter verified resolution notes..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>

              {isAdmin && editingSession.status === 'ACTIVE' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Assigned Employee
                  </label>
                  <select
                    value={editAgentId}
                    onChange={(e) => setEditAgentId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F172A]"
                  >
                    <option value="">Select an employee</option>
                    {editingSession.agent && !technicianOptions.some((member) => member.id === editingSession.agent?.id) && (
                      <option value={editingSession.agent.id}>{editingSession.agent.name} (current)</option>
                    )}
                    {technicianOptions
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.activeCallCount}/{m.maxConcurrentCalls})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={adminAssignMutation.isPending || editSessionMutation.isPending || editAgentId === editingSession.agent?.id || !technicianOptions.some((member) => member.id === editAgentId)}
                    onClick={() => adminAssignMutation.mutate({ sessionId: editingSession.id, agentId: editAgentId })}
                    className="mt-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 enabled:hover:bg-blue-50 disabled:opacity-50"
                  >
                    {adminAssignMutation.isPending ? 'Assigning...' : 'Assign employee'}
                  </button>
                </div>
              )}

              <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingSession(null)}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSessionMutation.isPending || adminAssignMutation.isPending}
                  className="rounded-full bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {editSessionMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <section id="customer-management" className="rounded-[20px] border border-[#E8EDF4] bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Customer Management
            </h2>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? 'Track which employee resolved each customer issue, inspect full details, edit records, or reassign.'
                : 'Inspect and update your assigned customer cases.'}
            </p>
          </div>
          <span className="rounded-full bg-[#EFF4FF] px-3 py-1 font-mono text-xs font-semibold text-[#2563EB]">
            {closedSessions.length} Completed • {activeSessions.length} Active
          </span>
        </div>

        <div className="flex flex-wrap gap-3 border-b border-slate-100 px-6 py-4">
          <label className="relative min-w-[13rem] flex-1 sm:max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
            <input
              aria-label="Search customer cases"
              value={caseSearch}
              onChange={(event) => { setCaseSearch(event.target.value); setCaseLimit(20); }}
              placeholder="Search customer, employee, or issue"
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-blue-500 focus:outline-none"
            />
          </label>
          <select
            aria-label="Filter cases by status"
            value={caseStatus}
            onChange={(event) => { setCaseStatus(event.target.value); setCaseLimit(20); }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="all">All cases</option>
            <option value="ACTIVE">Active</option>
            <option value="CLOSED">Completed</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          {matchingCases.length === 0 ? (
            <p className="px-6 py-10 text-center text-xs text-slate-500">
              {sessions.length ? 'No cases match your search.' : 'No assigned or completed customer cases recorded yet.'}
            </p>
          ) : (
            <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
              <thead className="bg-slate-50/80 font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-4 py-3">Issue &amp; Solution</th>
                  <th className="px-4 py-3">Handled / Completed By</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matchingCases.slice(0, caseLimit).map((session) => (
                    <tr key={session.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <p className="font-mono font-bold text-[#0F172A]">
                          #{session.customer.customerNumber}
                        </p>
                        <p className="mt-0.5 font-semibold text-slate-700">
                          {session.customer.name ?? 'Guest Customer'}
                        </p>
                        <p className="text-[11px] text-slate-400">{session.category}</p>
                      </td>
                      <td className="max-w-xs px-4 py-4">
                        <p className="line-clamp-1 font-medium text-[#0F172A]">{session.issue}</p>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                          {session.diagnosis
                            ? `Solved: ${session.diagnosis}`
                            : 'Awaiting technical resolution'}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-[#0F172A]">
                          {(session.status === 'CLOSED' ? session.closedBy?.name : undefined)
                            ?? session.agent?.name ?? session.superTechnician?.name ?? 'Unassigned'}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            session.status === 'CLOSED'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-blue-200 bg-blue-50 text-[#2563EB]'
                          }`}
                        >
                          {session.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditSession(session)}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#2563EB] hover:text-[#2563EB]"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedSession(session)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#0F172A] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#2563EB]"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>Inspect</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {matchingCases.length > caseLimit && (
          <div className="border-t border-slate-100 px-6 py-4">
            <button type="button" onClick={() => setCaseLimit((limit) => limit + 20)} className="text-xs font-semibold text-blue-700 hover:underline">
              Show more cases
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
