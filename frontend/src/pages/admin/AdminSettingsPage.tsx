import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { env } from '@/config/env';
import { resetMockDb } from '@/mocks/db.mock';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

export const AdminSettingsPage: React.FC = () => {
  const adminUser = useAppStore((s) => s.adminUser);
  const isAdmin = adminUser?.backendRole === 'ADMIN' || adminUser?.role === 'super_admin';
  const queryClient = useQueryClient();
  const [resetOpen, setResetOpen] = useState(false);

  const readyQuery = useQuery({
    queryKey: ['backend-ready-status'],
    queryFn: async () => {
      const { data } = await apiClient.get<{ success: boolean; database: string }>('/ready');
      return data;
    },
    enabled: !env.useMockApi,
    refetchInterval: 10000,
    retry: false,
  });

  const handleResetDemo = () => {
    resetMockDb();
    queryClient.invalidateQueries();
    setResetOpen(false);
    toast.success('Demonstration dataset restored to initial baseline.');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">
          {isAdmin ? 'Platform & Admin Settings' : 'Portal Settings'}
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Active session permissions, backend integration configuration, and feature governance.
        </p>
      </div>

      <div className="border border-slate-200 bg-white p-6 shadow-subtle space-y-4">
        <div className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
          <Shield className="h-4 w-4 text-corporate-blue" />
          {isAdmin ? 'Administrator Profile' : 'Super Technician Profile'}
        </div>
        <div className="grid gap-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-slate-500">Name</p>
            <p className="mt-0.5 font-semibold text-navy-900">{adminUser?.name}</p>
          </div>
          <div>
            <p className="text-slate-500">Email</p>
            <p className="mt-0.5 font-semibold text-navy-900">{adminUser?.email}</p>
          </div>
          <div>
            <p className="text-slate-500">Role</p>
            <p className="mt-0.5 font-semibold uppercase text-navy-900">
              {adminUser?.role.replace('_', ' ')}
            </p>
          </div>
        </div>
      </div>

      <div className="border border-slate-200 bg-white p-6 shadow-subtle space-y-4">
        <h2 className="font-display text-base font-bold text-navy-900">
          Frontend Runtime &amp; Backend Readiness
        </h2>
        <div className="divide-y divide-slate-100 text-xs">
          <div className="flex items-center justify-between py-3">
            <span className="text-slate-600">Configured API Base URL</span>
            <code className="font-mono text-navy-900">{env.apiBaseUrl}</code>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-slate-600">Mock API Demonstration Mode</span>
            <Badge variant={env.useMockApi ? 'warning' : 'success'}>
              {env.useMockApi ? 'Enabled (VITE_USE_MOCK_API=true)' : 'Disabled (Live Backend)'}
            </Badge>
          </div>
          {!env.useMockApi && (
            <div className="flex items-center justify-between py-3">
              <span className="text-slate-600">PostgreSQL Database Readiness</span>
              <Badge variant={readyQuery.data?.success ? 'success' : 'danger'}>
                {readyQuery.isLoading
                  ? 'Checking...'
                  : readyQuery.data?.success
                    ? readyQuery.data.database
                    : 'Unavailable'}
              </Badge>
            </div>
          )}
          <div className="flex items-center justify-between py-3">
            <span className="text-slate-600">Stage 2 AI Conversation Module</span>
            <Badge variant={env.enableAiChat ? 'blue' : 'neutral'}>
              {env.enableAiChat ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>
          {isAdmin && (
            <div className="flex items-center justify-between py-3">
              <span className="text-slate-600">Backend Refund Permission</span>
              <Badge variant={adminUser?.permissions.issueRefunds ? 'success' : 'neutral'}>
                {adminUser?.permissions.issueRefunds ? 'Granted' : 'Pending Backend Provisioning'}
              </Badge>
            </div>
          )}
        </div>
      </div>

      {isAdmin && env.useMockApi && (
        <div className="border border-amber-200 bg-amber-50 p-6 space-y-3">
          <h2 className="font-display text-sm font-bold text-amber-950">
            Demonstration Data Controls
          </h2>
          <p className="text-xs text-amber-900">
            Reset local mock orders, customers, onboarding responses, and conversations back to the
            initial baseline dataset.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setResetOpen(true)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Dataset
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleResetDemo}
        title="Reset Demonstration Dataset?"
        description="This restores all mock CRM customers, orders, payments, and onboarding records to their initial baseline values."
        confirmLabel="Reset Data"
      />
    </div>
  );
};
