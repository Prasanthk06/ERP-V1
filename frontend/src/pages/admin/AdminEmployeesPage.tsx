import { useQuery } from '@tanstack/react-query';
import { AdminDispatchRoster, type StaffMember } from '@/components/dashboard/AdminDispatchRoster';
import { ErrorState } from '@/components/common/StateFeedback';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types/api.types';

export function AdminEmployeesPage() {
  const roster = useQuery({
    queryKey: ['admin-employees'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<StaffMember[]>>('/admin/technicians');
      return data.data;
    },
    refetchInterval: 4000,
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold text-navy-900">Employees</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage accounts and review completed projects and paid invoice revenue by employee.
        </p>
      </header>
      {roster.isPending && <p role="status" className="text-sm text-slate-600">Loading employees…</p>}
      {roster.isError && <ErrorState description="Unable to load employees." onRetry={() => roster.refetch()} />}
      {roster.data && <AdminDispatchRoster roster={roster.data} />}
    </div>
  );
}
