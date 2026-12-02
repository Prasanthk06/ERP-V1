import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Headphones, Search } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { TableSkeleton } from '@/components/common/SkeletonLoader';
import { EmptyState, ErrorState, UnauthorizedState } from '@/components/common/StateFeedback';
import { ConversationStatusBadge } from '@/components/common/StatusBadge';
import { PaginationControls } from '@/components/dashboard/PaginationControls';
import { ChatMarkdown } from '@/components/chatbot/ChatMarkdown';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { env } from '@/config/env';
import { formatDateTime } from '@/utils/formatters';
import type { CustomerConversation } from '@/types/domain.types';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/utils/cn';

export const AdminConversationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedConvo, setSelectedConvo] = useState<CustomerConversation | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-conversations', search, statusFilter, page],
    queryFn: () =>
      adminService.getConversations({ search, status: statusFilter, page, pageSize: 6 }),
    enabled: env.enableAiChat,
  });

  if (!env.enableAiChat) {
    return <UnauthorizedState onReturnHome={() => navigate('/admin/dashboard')} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">Conversation Management</h1>
        <p className="mt-1 text-xs text-slate-600">
          Review post-onboarding client conversations, AI transcripts, and human support
          escalations.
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
            aria-label="Search conversations"
            className="w-full rounded-sm border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-corporate-blue focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter conversations by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-navy-900"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="escalated">Escalated to Human</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} cols={5} />
      ) : isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : 'Unable to load conversations.'}
          onRetry={() => refetch()}
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No conversations recorded"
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
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Last Activity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Transcript</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((convo) => (
                  <tr key={convo.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-navy-900">{convo.customerName}</p>
                      <p className="text-slate-500">{convo.companyName}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{convo.serviceName}</td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {formatDateTime(convo.lastMessageAt)}
                    </td>
                    <td className="px-4 py-3.5">
                      <ConversationStatusBadge status={convo.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedConvo(convo)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Chat ({convo.messages.length})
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
        open={Boolean(selectedConvo)}
        onClose={() => setSelectedConvo(null)}
        variant="drawer"
        title={`Transcript — ${selectedConvo?.companyName ?? ''}`}
        description={selectedConvo?.serviceName}
      >
        {selectedConvo && (
          <div className="space-y-4">
            {selectedConvo.escalationRequested && (
              <div className="flex items-start gap-2.5 border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                <Headphones className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">Human Support Escalation Requested</p>
                  <p className="mt-0.5">{selectedConvo.escalationReason}</p>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {selectedConvo.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'border p-3.5 text-xs',
                    msg.role === 'user'
                      ? 'border-navy-900 bg-navy-900 text-white ml-6'
                      : msg.role === 'system'
                        ? 'border-amber-200 bg-amber-50 text-amber-950'
                        : 'border-slate-200 bg-slate-50 mr-6'
                  )}
                >
                  <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-wider opacity-75">
                    <span>{msg.role}</span>
                    <span>{formatDateTime(msg.timestamp)}</span>
                  </div>
                  {msg.role === 'assistant' ? (
                    <ChatMarkdown content={msg.content} />
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
