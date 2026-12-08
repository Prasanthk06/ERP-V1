import { useQuery } from '@tanstack/react-query';
import { ErrorState } from '@/components/common/StateFeedback';
import { AdminDispatchRoster, type StaffMember } from '@/components/dashboard/AdminDispatchRoster';
import type { ApiResponse } from '@/types/api.types';
import { apiClient } from '@/services/api';

export function SuperTechEmployeesPage() {
  const roster = useQuery({
    queryKey: ['super-tech-employees'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<StaffMember[]>>('/super-tech/technicians');
      return data.data;
    },
    refetchInterval: 5000,
    retry: false,
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold text-navy-900">Employee Management</h1>
        <p className="mt-1 text-sm text-slate-600">
          Add employees and monitor their availability and support workload.
        </p>
      </header>
      {roster.isPending && <p role="status" className="text-sm text-slate-600">Loading employees.</p>}
      {roster.isError && <ErrorState description="Unable to load employees." onRetry={() => roster.refetch()} />}
      {roster.data && <AdminDispatchRoster roster={roster.data} superTechnicianMode />}
    </div>
  );
}
