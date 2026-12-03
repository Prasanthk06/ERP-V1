
import React, { useState } from 'react';

import {
  AgentSupportPanel,
} from '@/components/support/AgentSupportPanel';

import { InvoiceBuilder } from '@/components/invoice/InvoiceBuilder';

import {
  getStoredAdminToken,
} from '@/services/api';

import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import {
  Users,
  Clock,
  Headphones,
  CheckCircle2,
  Monitor,
  RefreshCw,
} from 'lucide-react';

import { apiClient } from '@/services/api';

// ==================== TYPES ====================

interface SupportSession {
  id: string;
  status: string;
  category: string;
  issue: string;
  mode: string;
  diagnosis: string | null;
  createdAt: string;

  customer: {
    customerNumber: number;
    name?: string;
    email?: string;
    phone?: string;
  };
}

// ==================== API FUNCTIONS ====================

async function getQueue(): Promise<SupportSession[]> {

  const { data } = await apiClient.get('/agent/queue');

  return data.data;

}

async function getAssignedSessions(): Promise<SupportSession[]> {

  const { data } = await apiClient.get('/agent/sessions');

  return data.data;

}

async function acceptSession(sessionId: string) {

  const { data } = await apiClient.post(
    `/agent/accept/${sessionId}`
  );

  return data.data;

}

// ==================== DASHBOARD ====================

export const AdminDashboardPage: React.FC = () => {

  const queryClient = useQueryClient();

  const [selectedSession, setSelectedSession] =
    useState<SupportSession | null>(null);

  // ==================== PENDING QUEUE ====================

  const queueQuery = useQuery({

    queryKey: ['employee-support-queue'],

    queryFn: getQueue,

    refetchInterval: 5000,

    retry: false,

  });

  // ==================== ASSIGNED CUSTOMERS ====================

  const sessionsQuery = useQuery({

    queryKey: ['employee-assigned-sessions'],

    queryFn: getAssignedSessions,

    refetchInterval: 5000,

    retry: false,

  });

  const queue = queueQuery.data ?? [];

  const sessions = sessionsQuery.data ?? [];

  const activeSessions = sessions.filter(
    session => session.status === 'ACTIVE'
  );

  const closedSessions = sessions.filter(
    session => session.status === 'CLOSED'
  );

  // ==================== ACCEPT REQUEST ====================

  const acceptMutation = useMutation({

    mutationFn: acceptSession,

    onSuccess: async () => {

      await queryClient.invalidateQueries({

        queryKey: ['employee-support-queue'],

      });

      await queryClient.invalidateQueries({

        queryKey: ['employee-assigned-sessions'],

      });

    },

  });

  // ==================== STATISTICS ====================

  const statistics = [

    {
      title: 'Pending Requests',
      value: queue.length,
      icon: Clock,
      color: 'text-amber-600',
    },

    {
      title: 'Active Sessions',
      value: activeSessions.length,
      icon: Headphones,
      color: 'text-blue-600',
    },

    {
      title: 'Assigned Customers',
      value: new Set(
        sessions.map(s => s.customer.customerNumber)
      ).size,
      icon: Users,
      color: 'text-navy-900',
    },

    {
      title: 'Completed Sessions',
      value: closedSessions.length,
      icon: CheckCircle2,
      color: 'text-emerald-600',
    },

  ];

  return (

    <div className="space-y-8">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="font-display text-2xl font-bold text-navy-900">

            Employee Support Dashboard

          </h1>

          <p className="mt-1 text-sm text-slate-500">

            Manage incoming customer requests and active
            technical support sessions.

          </p>

        </div>

        <button

          type="button"

          onClick={() => {

            void queueQuery.refetch();

            void sessionsQuery.refetch();

          }}

          className="flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-sm"

        >

          <RefreshCw className="h-4 w-4" />

          Refresh Dashboard

        </button>

      </div>

      {/* API ERRORS */}

      {(queueQuery.isError || sessionsQuery.isError) && (

        <div className="border border-red-200 bg-red-50 p-4 text-sm text-red-700">

          {queueQuery.error?.message ||
            sessionsQuery.error?.message ||
            'Unable to load support sessions.'}

        </div>

      )}

      {/* STATISTICS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {statistics.map(stat => {

          const Icon = stat.icon;

          return (

            <div

              key={stat.title}

              className="border border-slate-200 bg-white p-5 shadow-card"

            >

              <div className="flex items-center justify-between">

                <p className="text-sm text-slate-500">

                  {stat.title}

                </p>

                <Icon className={`h-5 w-5 ${stat.color}`} />

              </div>

              <p className="mt-4 text-3xl font-bold text-navy-900">

                {queueQuery.isLoading ||
                sessionsQuery.isLoading ||
                queueQuery.isError ||
                sessionsQuery.isError
                  ? '—'
                  : stat.value}

              </p>

            </div>

          );

        })}

      </div>

      {/* PENDING REQUESTS */}

      <section className="border border-slate-200 bg-white p-6">

        <div className="mb-5 flex items-center justify-between">

          <h2 className="font-display text-lg font-bold text-navy-900">

            Incoming Support Requests

          </h2>

          <span className="bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">

            {queue.length} Pending

          </span>

        </div>

        {queueQuery.isLoading && (

          <p className="py-8 text-center text-sm text-slate-500">

            Loading support requests...

          </p>

        )}

        {!queueQuery.isLoading &&
          !queueQuery.isError &&
          queue.length === 0 && (

          <p className="py-8 text-center text-sm text-slate-500">

            No pending support requests.

          </p>

        )}

        {acceptMutation.isError && (

          <p className="mb-4 bg-red-50 p-3 text-sm text-red-700">

            {acceptMutation.error.message}

          </p>

        )}

        <div className="space-y-4">

          {queue.map(session => (

            <div

              key={session.id}

              className="border border-slate-200 p-4"

            >

              <div className="flex flex-wrap items-start justify-between gap-4">

                <div>

                  <h3 className="font-bold text-navy-900">

                    Customer #{session.customer.customerNumber}

                  </h3>

                  <p className="mt-1 text-xs font-medium text-blue-600">

                    {session.category}

                  </p>

                </div>

                <button

                  type="button"

                  disabled={acceptMutation.isPending}

                  onClick={() =>

                    acceptMutation.mutate(session.id)

                  }

                  className="bg-navy-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"

                >

                  {acceptMutation.isPending &&
                  acceptMutation.variables === session.id

                    ? 'Accepting...'

                    : 'Accept Request'}

                </button>

              </div>

              <p className="mt-4 text-sm text-slate-700">

                {session.issue}

              </p>

              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">

                <Monitor className="h-4 w-4" />

                {session.mode?.replaceAll('_', ' ')}

              </div>

            </div>

          ))}

        </div>

      </section>

      {/* ACTIVE SESSIONS */}

      <section className="border border-slate-200 bg-white p-6">

        <h2 className="mb-5 font-display text-lg font-bold text-navy-900">

          My Active Support Sessions

        </h2>

        {!sessionsQuery.isLoading &&
          !sessionsQuery.isError &&
          activeSessions.length === 0 && (

          <p className="py-8 text-center text-sm text-slate-500">

            You have no active support sessions.

          </p>

        )}

        <div className="space-y-4">

          {activeSessions.map(session => (

            <div

              key={session.id}

              className="border border-emerald-200 bg-emerald-50/40 p-4"

            >

              <div className="flex flex-wrap items-center justify-between gap-4">

                <div>

                  <p className="font-bold text-navy-900">

                    Customer #{session.customer.customerNumber}

                  </p>

                  <p className="mt-1 text-sm text-slate-600">

                    {session.customer.name ?? 'Guest Customer'}

                  </p>

                  <p className="mt-2 text-xs font-semibold text-emerald-700">

                    ACTIVE

                  </p>

                </div>

                <button

                  type="button"

                  onClick={() => setSelectedSession(session)}

                  className="flex items-center gap-2 bg-navy-900 px-4 py-2 text-sm text-white"

                >

                  <Headphones className="h-4 w-4" />

                  Open Session

                </button>

              </div>

              <p className="mt-3 text-sm text-slate-600">

                {session.issue}

              </p>

            </div>

          ))}

        </div>

      </section>

      {/* SELECTED CUSTOMER WORKSPACE */}

      {selectedSession && (

        <section className="border border-slate-200 bg-white p-6 shadow-card">

          <div className="flex items-center justify-between">

            <h2 className="font-display text-lg font-bold text-navy-900">

              Customer Support Workspace

            </h2>

            <button

              type="button"

              onClick={() => setSelectedSession(null)}

              className="text-sm text-slate-500"

            >

              Close

            </button>

          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">

            <div>

              <p className="text-xs text-slate-500">

                Customer Number

              </p>

              <p className="font-bold">

                {selectedSession.customer.customerNumber}

              </p>

            </div>

            <div>

              <p className="text-xs text-slate-500">

                Customer Name

              </p>

              <p className="font-bold">

                {selectedSession.customer.name ??
                  'Guest Customer'}

              </p>

            </div>

            <div>

              <p className="text-xs text-slate-500">

                Service Category

              </p>

              <p className="font-bold">

                {selectedSession.category}

              </p>

            </div>

            <div>

              <p className="text-xs text-slate-500">

                Assistance Mode

              </p>

              <p className="font-bold">

                {selectedSession.mode?.replaceAll('_', ' ')}

              </p>

            </div>

          </div>

          <div className="mt-5 border border-slate-200 bg-slate-50 p-4">

            <p className="text-xs font-semibold text-slate-500">

              Reported Issue

            </p>

            <p className="mt-2 text-sm">

              {selectedSession.issue}

            </p>

          </div>

          <div className="mt-6">

              <AgentSupportPanel

                key={selectedSession.id}

                sessionId={selectedSession.id}

                employeeToken={getStoredAdminToken() ?? ''}

                customerNumber={
                  selectedSession.customer.customerNumber
                }

                mode={selectedSession.mode}

              />

              <div className="mt-6">

                <InvoiceBuilder

                  key={selectedSession.id}

                  sessionId={selectedSession.id}

                  customerNumber={
                    selectedSession.customer.customerNumber
                  }

                  customerName={
                    selectedSession.customer.name ??
                    'Guest Customer'
                  }

                  existingDiagnosis={
                    selectedSession.diagnosis
                  }

                />

              </div>

            </div>

        </section>

      )}

    </div>

  );

};
