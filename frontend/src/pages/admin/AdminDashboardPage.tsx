import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Headphones,
  RefreshCw,
  Shuffle,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { AgentSupportPanel } from '@/components/support/AgentSupportPanel';
import { InvoiceBuilder } from '@/components/invoice/InvoiceBuilder';
import { SupportAnalyticsCharts } from '@/components/dashboard/SupportAnalyticsCharts';
import {
  AdminDispatchRoster,
  type StaffMember,
} from '@/components/dashboard/AdminDispatchRoster';
import { apiClient, getStoredAdminToken } from '@/services/api';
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
    customerNumber: number;
    name?: string;
    email?: string;
    phone?: string;
  };
}

interface AdminDashboardPayload {
  queue: SupportSession[];
  sessions: SupportSession[];
  technicians: StaffMember[];
}

async function getQueue(): Promise<SupportSession[]> {
  const { data } = await apiClient.get('/agent/queue');
  return data.data;
}

async function getAssignedSessions(): Promise<SupportSession[]> {
  const { data } = await apiClient.get('/agent/sessions');
  return data.data;
}

async function getAdminOverview(): Promise<AdminDashboardPayload> {
  const { data } = await apiClient.get('/admin/dashboard');
  return data.data;
}

async function acceptSession(sessionId: string): Promise<SupportSession> {
  const { data } = await apiClient.post(`/agent/accept/${sessionId}`);
  return data.data;
}

async function autoClaimNextSession(): Promise<SupportSession> {
  const { data } = await apiClient.post('/agent/auto-claim');
  return data.data;
}

async function joinAsSuperTech(sessionId: string): Promise<SupportSession> {
  const { data } = await apiClient.post(`/agent/join/${sessionId}`);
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

  const isAdmin =
    adminUser?.backendRole === 'ADMIN' || adminUser?.role === 'super_admin';
  const isSuperTech =
    adminUser?.backendRole === 'SUPER_TECHNICIAN' ||
    adminUser?.role === 'operations_manager';

  const adminQuery = useQuery({
    queryKey: ['admin-dispatch-overview'],
    queryFn: getAdminOverview,
    enabled: isAdmin,
    refetchInterval: 4000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const queueQuery = useQuery({
    queryKey: ['employee-support-queue'],
    queryFn: getQueue,
    enabled: !isAdmin,
    refetchInterval: 4000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const sessionsQuery = useQuery({
    queryKey: ['employee-assigned-sessions'],
    queryFn: getAssignedSessions,
    enabled: !isAdmin,
    refetchInterval: 4000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const queue = isAdmin ? adminQuery.data?.queue ?? [] : queueQuery.data ?? [];
  const sessions = isAdmin ? adminQuery.data?.sessions ?? [] : sessionsQuery.data ?? [];
  const roster = isAdmin ? adminQuery.data?.technicians ?? [] : [];
  const technicianOptions = roster.filter((m) => m.role === 'AGENT' && m.active);
  const superTechOptions = roster.filter(
    (m) => m.role === 'SUPER_TECHNICIAN' && m.active
  );

  const activeSessions = sessions.filter((session) => session.status === 'ACTIVE');
  const closedSessions = sessions.filter((session) => session.status === 'CLOSED');

  const isLoading = isAdmin
    ? adminQuery.isLoading
    : queueQuery.isLoading || sessionsQuery.isLoading;
  const isError = isAdmin
    ? adminQuery.isError
    : queueQuery.isError || sessionsQuery.isError;
  const isFetching = isAdmin
    ? adminQuery.isFetching
    : queueQuery.isFetching || sessionsQuery.isFetching;
  const errorMessage = isAdmin
    ? adminQuery.error?.message
    : queueQuery.error?.message || sessionsQuery.error?.message;

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-dispatch-overview'] }),
      queryClient.invalidateQueries({ queryKey: ['employee-support-queue'] }),
      queryClient.invalidateQueries({ queryKey: ['employee-assigned-sessions'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-notifications'] }),
    ]);
  };

  const acceptMutation = useMutation({
    mutationFn: acceptSession,
    onSuccess: async (accepted) => {
      toast.success(
        `Accepted support request for Customer #${accepted.customer.customerNumber}`
      );
      setSelectedSession(accepted);
      await invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to accept session.');
    },
  });

  const autoClaimMutation = useMutation({
    mutationFn: autoClaimNextSession,
    onSuccess: async (claimed) => {
      toast.success(
        `Claimed next ticket for Customer #${claimed.customer.customerNumber}`
      );
      setSelectedSession(claimed);
      await invalidateAll();
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : 'No pending support requests available.'
      );
    },
  });

  const superJoinMutation = useMutation({
    mutationFn: joinAsSuperTech,
    onSuccess: async (joinedSession) => {
      toast.success(
        `Joined Customer #${joinedSession.customer.customerNumber} live call as Super Technician`
      );
      setSelectedSession(joinedSession);
      await invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to join call.');
    },
  });

  const adminAssignMutation = useMutation({
    mutationFn: async (payload: {
      sessionId: string;
      agentId?: string;
      superTechnicianId?: string | null;
      force?: boolean;
    }) => {
      const { data } = await apiClient.post(
        `/admin/sessions/${payload.sessionId}/assign`,
        {
          agentId: payload.agentId,
          superTechnicianId: payload.superTechnicianId,
          force: payload.force ?? true,
        }
      );
      return data.data as SupportSession;
    },
    onSuccess: async (updated) => {
      toast.success(
        `Session #${updated.customer.customerNumber} dispatched cleanly.`
      );
      if (selectedSession?.id === updated.id) {
        setSelectedSession(updated);
      }
      await invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to assign technician.');
    },
  });

  const adminAutoAssignMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const { data } = await apiClient.post(`/admin/sessions/${sessionId}/auto-assign`);
      return data.data as SupportSession;
    },
    onSuccess: async (updated) => {
      toast.success(
        `Round-robin assigned Customer #${updated.customer.customerNumber} to ${updated.agent?.name ?? 'technician'}`
      );
      await invalidateAll();
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : 'All technicians are currently busy.'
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

  const statistics = [
    {
      code: '01',
      eyebrow: 'Intake Queue',
      title: 'Pending Requests',
      caption: 'Awaiting engineer claim',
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
    },
    {
      code: '02',
      eyebrow: 'Live Workspace',
      title: 'Active Sessions',
      caption: isAdmin || isSuperTech ? 'All live calls' : 'Assigned live workspace',
      value: activeSessions.length,
      icon: Headphones,
      accentBar: 'bg-[#2563EB]',
      iconBox: 'border-blue-200 bg-blue-50 text-[#2563EB]',
      pillClass:
        activeSessions.length > 0
          ? 'border-blue-200 bg-blue-50 text-[#1D4ED8]'
          : 'border-slate-200 bg-slate-50 text-slate-600',
      dotColor: activeSessions.length > 0 ? 'bg-[#2563EB]' : 'bg-slate-400',
      statusText: activeSessions.length > 0 ? 'Live Now' : 'Standby',
      footerLabel: 'Diagnosed',
      footerValue: `${diagnosedActive}/${activeSessions.length} (${activeDiagnosisRate}%)`,
      progressPercent: activeDiagnosisRate,
      progressColor: 'bg-[#2563EB]',
    },
    {
      code: '03',
      eyebrow: 'Client Accounts',
      title: 'Assigned Customers',
      caption: 'Distinct customer accounts',
      value: uniqueCustomers,
      icon: Users,
      accentBar: 'bg-[#3730A3]',
      iconBox: 'border-indigo-200 bg-indigo-50 text-[#3730A3]',
      pillClass:
        uniqueCustomers > 0
          ? 'border-indigo-200 bg-indigo-50 text-[#3730A3]'
          : 'border-slate-200 bg-slate-50 text-slate-600',
      dotColor: uniqueCustomers > 0 ? 'bg-[#3730A3]' : 'bg-slate-400',
      statusText: uniqueCustomers > 0 ? 'Verified IDs' : 'No Accounts',
      footerLabel: 'Handled Load',
      footerValue: `${sessions.length} ${sessions.length === 1 ? 'Ticket' : 'Tickets'}`,
      progressPercent: assignedLoadShare,
      progressColor: 'bg-[#3730A3]',
    },
    {
      code: '04',
      eyebrow: 'Resolution Log',
      title: 'Completed Sessions',
      caption: 'Closed & documented',
      value: closedSessions.length,
      icon: CheckCircle2,
      accentBar: 'bg-[#059669]',
      iconBox: 'border-emerald-200 bg-emerald-50 text-[#059669]',
      pillClass:
        closedSessions.length > 0
          ? 'border-emerald-200 bg-emerald-50 text-[#047857]'
          : 'border-slate-200 bg-slate-50 text-slate-600',
      dotColor: closedSessions.length > 0 ? 'bg-[#059669]' : 'bg-slate-400',
      statusText: closedSessions.length > 0 ? 'Resolved' : 'Awaiting Close',
      footerLabel: 'Completion Rate',
      footerValue: `${completionRate}%`,
      progressPercent: completionRate,
      progressColor: 'bg-[#059669]',
    },
  ];

  const lastSyncTime = isAdmin
    ? adminQuery.dataUpdatedAt || 0
    : Math.max(queueQuery.dataUpdatedAt || 0, sessionsQuery.dataUpdatedAt || 0);

  const lastSyncLabel =
    lastSyncTime > 0
      ? new Date(lastSyncTime).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : 'Syncing...';

  const portalTitle = isAdmin
    ? 'Admin Dispatch & Operations Dashboard'
    : isSuperTech
      ? 'Super Technician Escalation Portal'
      : 'Employee Support Dashboard';

  const portalSubtitle = isAdmin
    ? 'Manage round-robin assignments, override busy capacities, monitor employees, and oversee live calls.'
    : isSuperTech
      ? 'Monitor all employee calls across the organization and join any active call in real time.'
      : 'Manage incoming customer requests, live WebRTC sessions, and diagnosis-verified invoices.';

  return (
    <div className="space-y-8">
      {/* ARCHITECTURAL EXECUTIVE COMMAND STRIP */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#1D4ED8]">
            Lin &amp; S Operations Telemetry •{' '}
            {isAdmin ? 'Admin Access' : isSuperTech ? 'Super Technician Access' : 'Employee Access'}
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#0B1B35] sm:text-3xl">
            {portalTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{portalSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-subtle">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span className="font-mono">Live Sync (4s) • {lastSyncLabel}</span>
          </div>

          {!isAdmin && !isSuperTech && queue.length > 0 && (
            <button
              type="button"
              disabled={autoClaimMutation.isPending}
              onClick={() => autoClaimMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              {autoClaimMutation.isPending ? 'Claiming...' : 'Claim Next (Round-Robin)'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (isAdmin) {
                void adminQuery.refetch();
              } else {
                void queueQuery.refetch();
                void sessionsQuery.refetch();
              }
            }}
            className="inline-flex items-center gap-2 rounded-md bg-[#0B1B35] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#1D3557]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh Dashboard
          </button>
        </div>
      </div>

      {/* API ERRORS */}
      {isError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage || 'Unable to load support sessions.'}
        </div>
      )}

      {/* EXECUTIVE KPI TELEMETRY GRID */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statistics.map((stat) => {
          const Icon = stat.icon;
          const isUnavailable = isLoading || isError;

          return (
            <div
              key={stat.title}
              className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-subtle transition-all duration-150 hover:border-slate-300 hover:shadow-card"
            >
              <div className={`h-1 w-full ${stat.accentBar}`} aria-hidden="true" />

              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                      {stat.code} · {stat.eyebrow}
                    </span>
                    <h2 className="mt-1 font-display text-xs font-bold uppercase tracking-wider text-[#0B1B35]">
                      {stat.title}
                    </h2>
                  </div>

                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${stat.iconBox}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>

                <div className="mt-4 flex items-baseline justify-between gap-2">
                  <p className="font-display text-3xl font-bold tracking-tight text-[#0B1B35] tabular-nums">
                    {isUnavailable ? '—' : stat.value}
                  </p>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${stat.pillClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${stat.dotColor}`} aria-hidden="true" />
                    {isUnavailable ? 'Syncing' : stat.statusText}
                  </span>
                </div>

                <p className="mt-1 text-xs text-slate-500">{stat.caption}</p>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-500">{stat.footerLabel}</span>
                    <span className="font-mono font-semibold text-[#0B1B35] tabular-nums">
                      {isUnavailable ? '—' : stat.footerValue}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F6]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${stat.progressColor}`}
                      style={{ width: `${isUnavailable ? 0 : stat.progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ADMIN ONLY: TECHNICIAN AVAILABILITY & STAFF PROVISIONING */}
      {isAdmin && roster.length > 0 && <AdminDispatchRoster roster={roster} />}

      {/* REAL-TIME ANALYTICS TELEMETRY */}
      <SupportAnalyticsCharts queue={queue} sessions={sessions} />

      {/* QUEUE & ACTIVE SESSIONS */}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        {/* PENDING REQUESTS */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-subtle">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1B35]">
                Incoming Support Requests
              </h2>
              <p className="text-xs text-slate-500">
                {isAdmin
                  ? 'Unattended or queued leads ready for round-robin or force assignment'
                  : 'Unclaimed queue awaiting acceptance'}
              </p>
            </div>
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-[#0B1B35]">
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
              <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 py-10 text-center text-xs text-slate-500">
                No pending support requests.
              </p>
            )}

            <div className="divide-y divide-slate-200">
              {queue.map((session) => {
                const chosenTechId =
                  assigneeBySession[session.id] ?? technicianOptions[0]?.id ?? '';

                return (
                  <div key={session.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-mono text-sm font-bold text-[#0B1B35]">
                              Customer #{session.customer.customerNumber}
                            </p>
                            <span className="rounded-sm border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                              {session.category}
                            </span>
                            <span className="rounded-sm border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                              {session.mode?.replaceAll('_', ' ')}
                            </span>
                          </div>
                          {session.customer.name && (
                            <p className="mt-1 text-xs font-semibold text-slate-800">
                              {session.customer.name}
                            </p>
                          )}
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                            {session.issue}
                          </p>
                        </div>

                        {!isAdmin && (
                          <button
                            type="button"
                            disabled={acceptMutation.isPending}
                            onClick={() => acceptMutation.mutate(session.id)}
                            className="rounded-md bg-[#0B1B35] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
                          >
                            {acceptMutation.isPending && acceptMutation.variables === session.id
                              ? 'Accepting...'
                              : 'Accept Request'}
                          </button>
                        )}
                      </div>

                      {/* ADMIN DISPATCH CONTROLS: ROUND ROBIN OR FORCE OVERRIDE */}
                      {isAdmin && technicianOptions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                          <select
                            value={chosenTechId}
                            onChange={(e) =>
                              setAssigneeBySession((prev) => ({
                                ...prev,
                                [session.id]: e.target.value,
                              }))
                            }
                            aria-label={`Assign employee for customer #${session.customer.customerNumber}`}
                            className="min-w-[180px] flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B1B35]"
                          >
                            {technicianOptions.map((tech) => (
                              <option key={tech.id} value={tech.id}>
                                {tech.name} ({tech.activeCallCount}/{tech.maxConcurrentCalls}{' '}
                                {tech.availability})
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={adminAssignMutation.isPending || !chosenTechId}
                            onClick={() =>
                              adminAssignMutation.mutate({
                                sessionId: session.id,
                                agentId: chosenTechId,
                                force: true,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded bg-[#0B1B35] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:opacity-50"
                          >
                            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Assign / Force</span>
                          </button>

                          <button
                            type="button"
                            disabled={adminAutoAssignMutation.isPending}
                            onClick={() => adminAutoAssignMutation.mutate(session.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#2563EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-50 disabled:opacity-50"
                          >
                            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Round-Robin</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ACTIVE SESSIONS */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-subtle">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1B35]">
                {isAdmin || isSuperTech
                  ? 'All Active Support Calls'
                  : 'My Active Support Sessions'}
              </h2>
              <p className="text-xs text-slate-500">
                {isSuperTech
                  ? 'Click Join Live Call to enter any active employee call simultaneously'
                  : isAdmin
                    ? 'Live employee calls with reassignment & Super Tech escalation'
                    : 'Assigned customer workspaces'}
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
                const chosenTechId =
                  assigneeBySession[session.id] ??
                  session.agent?.id ??
                  technicianOptions[0]?.id ??
                  '';
                const chosenSuperId =
                  superAssigneeBySession[session.id] ??
                  session.superTechnician?.id ??
                  superTechOptions[0]?.id ??
                  '';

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
                          disabled={superJoinMutation.isPending}
                          onClick={() => superJoinMutation.mutate(session.id)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#3730A3] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:opacity-50"
                        >
                          <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {superJoinMutation.isPending &&
                            superJoinMutation.variables === session.id
                              ? 'Joining Call...'
                              : 'Join Live Call'}
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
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
                    {isAdmin && (
                      <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-2">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={chosenTechId}
                            onChange={(e) =>
                              setAssigneeBySession((prev) => ({
                                ...prev,
                                [session.id]: e.target.value,
                              }))
                            }
                            aria-label={`Reassign employee for session ${session.customer.customerNumber}`}
                            className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-[#0B1B35]"
                          >
                            {technicianOptions.map((tech) => (
                              <option key={tech.id} value={tech.id}>
                                Employee: {tech.name} ({tech.activeCallCount}/{tech.maxConcurrentCalls})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={adminAssignMutation.isPending || !chosenTechId}
                            onClick={() =>
                              adminAssignMutation.mutate({
                                sessionId: session.id,
                                agentId: chosenTechId,
                                force: true,
                              })
                            }
                            className="rounded bg-[#0B1B35] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#2563EB]"
                          >
                            Reassign
                          </button>
                        </div>

                        {superTechOptions.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={chosenSuperId}
                              onChange={(e) =>
                                setSuperAssigneeBySession((prev) => ({
                                  ...prev,
                                  [session.id]: e.target.value,
                                }))
                              }
                              aria-label={`Assign super technician for session ${session.customer.customerNumber}`}
                              className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-[#0B1B35]"
                            >
                              {superTechOptions.map((st) => (
                                <option key={st.id} value={st.id}>
                                  Super Tech: {st.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={adminAssignMutation.isPending || !chosenSuperId}
                              onClick={() =>
                                adminAssignMutation.mutate({
                                  sessionId: session.id,
                                  superTechnicianId: chosenSuperId,
                                  force: true,
                                })
                              }
                              className="rounded bg-[#3730A3] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#2563EB]"
                            >
                              Escalate
                            </button>
                          </div>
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

      {/* SELECTED CUSTOMER WORKSPACE */}
      {selectedSession && (
        <section className="rounded-xl border border-slate-300 bg-white p-6 shadow-elevated">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1D4ED8]">
                {isSuperTech
                  ? 'Super Technician Multi-Party Call Workspace'
                  : 'Active Engineering Workspace'}
              </p>
              <h2 className="mt-0.5 font-display text-lg font-bold text-[#0B1B35]">
                Customer Support Workspace
              </h2>
            </div>

            <div className="flex items-center gap-2.5">
              {selectedSession.status === 'ACTIVE' && (
                <button
                  type="button"
                  disabled={closeMutation.isPending}
                  onClick={() => closeMutation.mutate(selectedSession.id)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:border-red-300 hover:bg-red-50 disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {closeMutation.isPending ? 'Closing...' : 'Close Session'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-[#0B1B35] hover:text-[#0B1B35]"
              >
                Close
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-slate-50/70 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Customer Number
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-[#0B1B35]">
                {selectedSession.customer.customerNumber}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Customer Name
              </p>
              <p className="mt-1 text-sm font-bold text-[#0B1B35]">
                {selectedSession.customer.name ?? 'Guest Customer'}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Service Category
              </p>
              <p className="mt-1 text-sm font-bold text-[#0B1B35]">
                {selectedSession.category}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Assistance Mode
              </p>
              <p className="mt-1 text-sm font-bold text-[#0B1B35]">
                {selectedSession.mode?.replaceAll('_', ' ')}
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Reported Issue
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#0B1B35]">
              {selectedSession.issue}
            </p>
          </div>

          <div className="mt-6">
            <AgentSupportPanel
              key={`rtc-${selectedSession.id}`}
              sessionId={selectedSession.id}
              employeeToken={getStoredAdminToken() ?? ''}
              customerNumber={selectedSession.customer.customerNumber}
              mode={selectedSession.mode}
              portalRole={isSuperTech || isAdmin ? 'SUPER_TECHNICIAN' : 'AGENT'}
              assignedAgentName={selectedSession.agent?.name ?? null}
            />

            <div className="mt-6">
              <InvoiceBuilder
                key={`inv-${selectedSession.id}`}
                sessionId={selectedSession.id}
                customerNumber={selectedSession.customer.customerNumber}
                customerName={selectedSession.customer.name ?? 'Guest Customer'}
                existingDiagnosis={selectedSession.diagnosis}
              />
            </div>
          </div>
        </section>
      )}

      {/* COMPLETED SESSIONS */}
      {closedSessions.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-subtle">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1B35]">
                Completed Support Sessions
              </h2>
              <p className="text-xs text-slate-500">Closed cases &amp; final diagnoses</p>
            </div>
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-700">
              {closedSessions.length} Closed
            </span>
          </div>

          <div className="divide-y divide-slate-200 p-6">
            {closedSessions.slice(0, 12).map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="font-mono text-xs font-bold text-[#0B1B35]">
                    Customer #{session.customer.customerNumber} • {session.category}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {session.customer.name ?? 'Guest Customer'}
                    {session.agent ? ` • Tech: ${session.agent.name}` : ''}
                    {session.diagnosis ? ` • Diagnosis: ${session.diagnosis}` : ''}
                  </p>
                </div>

                <span className="rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-700">
                  CLOSED
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
