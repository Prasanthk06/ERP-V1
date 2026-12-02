import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Search } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { TableSkeleton } from '@/components/common/SkeletonLoader';
import { EmptyState, ErrorState } from '@/components/common/StateFeedback';
import { OnboardingStatusBadge } from '@/components/common/StatusBadge';
import { PaginationControls } from '@/components/dashboard/PaginationControls';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { PROVISIONAL_ONBOARDING_QUESTIONS } from '@/constants/onboarding.constants';
import { formatDateTime } from '@/utils/formatters';
import type { OnboardingSession } from '@/types/domain.types';

export const AdminOnboardingPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedSession, setSelectedSession] = useState<OnboardingSession | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-onboarding', search, statusFilter, page],
    queryFn: () =>
      adminService.getOnboardingRecords({ search, status: statusFilter, page, pageSize: 6 }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">Onboarding Management</h1>
        <p className="mt-1 text-xs text-slate-600">
          Inspect client completion progress and responses across all five mandatory intake
          questions.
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
            placeholder="Search by customer, company, or service..."
            aria-label="Search onboarding records"
            className="w-full rounded-sm border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-corporate-blue focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter onboarding records by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-navy-900"
        >
          <option value="all">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="in_progress">In Progress</option>
          <option value="not_started">Not Started</option>
        </select>
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} cols={6} />
      ) : isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : 'Unable to load onboarding records.'}
          onRetry={() => refetch()}
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No onboarding sessions found"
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
                  <th className="px-4 py-3">Customer / Company</th>
                  <th className="px-4 py-3">Purchased Service</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Completion Date</th>
                  <th className="px-4 py-3 text-right">Questionnaire</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((sess) => (
                  <tr key={sess.sessionId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-navy-900">{sess.customerName}</p>
                      <p className="text-slate-500">{sess.companyName}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{sess.serviceName}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 bg-slate-100">
                          <div
                            className="h-full bg-corporate-blue"
                            style={{ width: `${sess.completionPercentage}%` }}
                          />
                        </div>
                        <span className="font-semibold tabular-nums">
                          {sess.completionPercentage}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <OnboardingStatusBadge status={sess.status} />
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {sess.completedAt ? formatDateTime(sess.completedAt) : 'In progress'}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedSession(sess)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Responses ({sess.answers.length}/5)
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
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        variant="drawer"
        title={`Onboarding Dossier — ${selectedSession?.companyName ?? ''}`}
        description={`${selectedSession?.customerName} • ${selectedSession?.serviceName}`}
      >
        {selectedSession && (
          <div className="space-y-4">
            {PROVISIONAL_ONBOARDING_QUESTIONS.map((q) => {
              const ans = selectedSession.answers.find((a) => a.questionId === q.id);
              return (
                <div key={q.id} className="border border-slate-200 p-4 text-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Question {q.order} of 5
                  </p>
                  <p className="mt-1 font-semibold text-navy-900">{q.prompt}</p>
                  {ans ? (
                    <div className="mt-2 bg-slate-50 p-3 text-slate-800">
                      <p className="whitespace-pre-wrap">{ans.answer}</p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        Submitted {formatDateTime(ans.answeredAt)}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 italic text-slate-400">Awaiting client response</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
};
