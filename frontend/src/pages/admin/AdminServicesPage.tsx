import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit3, Plus, Power } from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '@/services/admin.service';
import { TableSkeleton } from '@/components/common/SkeletonLoader';
import { ErrorState, UnauthorizedState } from '@/components/common/StateFeedback';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { env } from '@/config/env';
import { serviceManagementSchema, type ServiceManagementFormValues } from '@/schemas/forms.schema';
import { useAppStore } from '@/store/useAppStore';
import { formatCurrency } from '@/utils/formatters';
import type { CorporateService } from '@/types/domain.types';
import { useNavigate } from 'react-router-dom';

export const AdminServicesPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const adminUser = useAppStore((s) => s.adminUser);
  const canEditCatalog = env.useMockApi || Boolean(adminUser?.permissions.manageServices);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<CorporateService | null>(null);
  const [toggleTarget, setToggleTarget] = useState<CorporateService | null>(null);

  const { data: services = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-services'],
    queryFn: () => adminService.getAllServicesAdmin(),
    enabled: env.enableAdminServiceManagement,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ServiceManagementFormValues>({
    resolver: zodResolver(serviceManagementSchema),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: CorporateService) => adminService.saveServiceAdmin(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-services'] });
      queryClient.invalidateQueries({ queryKey: ['public-services'] });
      toast.success('Service catalog updated.');
      setModalOpen(false);
      setEditingService(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to save service.');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminService.toggleServiceActive(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-services'] });
      queryClient.invalidateQueries({ queryKey: ['public-services'] });
      toast.success('Service visibility updated.');
      setToggleTarget(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to update status.');
    },
  });

  if (!env.enableAdminServiceManagement) {
    return <UnauthorizedState onReturnHome={() => navigate('/admin/dashboard')} />;
  }

  const openCreateModal = () => {
    setEditingService(null);
    reset({
      name: '',
      category: 'Advisory & Strategy',
      shortDescription: '',
      detailedDescription: '',
      amount: 1500,
      currency: 'USD',
      billingLabel: 'Placeholder Engagement Fee',
      estimatedTimeline: '2–3 Business Weeks',
      keyFeaturesText: 'Executive diagnostic review\nGovernance framework design',
      inclusionsText: '5-question structured intake\nExecutive summary readout',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (svc: CorporateService) => {
    setEditingService(svc);
    reset({
      name: svc.name,
      category: svc.category,
      shortDescription: svc.shortDescription,
      detailedDescription: svc.detailedDescription,
      amount: svc.pricing.amount ?? 0,
      currency: svc.pricing.currency,
      billingLabel: svc.pricing.billingLabel,
      estimatedTimeline: svc.estimatedTimeline,
      keyFeaturesText: svc.keyFeatures.join('\n'),
      inclusionsText: svc.inclusions.join('\n'),
      isActive: svc.isActive,
    });
    setModalOpen(true);
  };

  const onSubmitForm = (values: ServiceManagementFormValues) => {
    const id = editingService?.id || `svc-lin-${Date.now()}`;
    const payload: CorporateService = {
      id,
      slug: values.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: values.name,
      category: values.category,
      iconName: editingService?.iconName ?? 'briefcase',
      shortDescription: values.shortDescription,
      detailedDescription: values.detailedDescription,
      keyFeatures: values.keyFeaturesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      inclusions: values.inclusionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      pricing: {
        amount: values.amount > 0 ? values.amount : null,
        currency: values.currency.toUpperCase(),
        billingLabel: values.billingLabel,
        isPlaceholder: true,
      },
      estimatedTimeline: values.estimatedTimeline,
      isPlaceholder: true,
      isActive: values.isActive,
    };
    saveMutation.mutate(payload);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">Service Management</h1>
          <p className="mt-1 text-xs text-slate-600">
            Add, edit, price, and activate corporate service offerings synchronized with the public
            landing catalog.
          </p>
        </div>
        {canEditCatalog ? (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Corporate Service
          </Button>
        ) : (
          <Badge variant="neutral">Read-Only Catalog (ADMIN role required to edit)</Badge>
        )}
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : 'Failed to load services.'}
          onRetry={() => refetch()}
        />
      ) : (
        <div className="overflow-hidden border border-slate-200 bg-white shadow-subtle">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Service Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Pricing</th>
                  <th className="px-4 py-3">Timeline</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {services.map((svc) => (
                  <tr key={svc.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-navy-900">{svc.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">{svc.id}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{svc.category}</td>
                    <td className="px-4 py-3.5 font-semibold text-navy-900 tabular-nums">
                      {formatCurrency(svc.pricing.amount, svc.pricing.currency)}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{svc.estimatedTimeline}</td>
                    <td className="px-4 py-3.5">
                      <Badge variant={svc.isActive ? 'success' : 'neutral'}>
                        {svc.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!canEditCatalog}
                        onClick={() => openEditModal(svc)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={!canEditCatalog}
                        onClick={() => setToggleTarget(svc)}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {svc.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingService ? 'Edit Corporate Service' : 'Create Corporate Service'}
        size="xl"
      >
        <form onSubmit={handleSubmit(onSubmitForm)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Service Name"
              required
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              label="Category"
              required
              error={errors.category?.message}
              {...register('category')}
            />
          </div>

          <Input
            label="Short Description"
            required
            error={errors.shortDescription?.message}
            {...register('shortDescription')}
          />

          <Textarea
            label="Detailed Scope Description"
            rows={3}
            required
            error={errors.detailedDescription?.message}
            {...register('detailedDescription')}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Price Amount (0 = Custom Quote)"
              type="number"
              required
              error={errors.amount?.message}
              {...register('amount')}
            />
            <Input
              label="Currency"
              required
              error={errors.currency?.message}
              {...register('currency')}
            />
            <Input
              label="Billing Label"
              required
              error={errors.billingLabel?.message}
              {...register('billingLabel')}
            />
          </div>

          <Input
            label="Estimated Delivery Timeline"
            required
            error={errors.estimatedTimeline?.message}
            {...register('estimatedTimeline')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Textarea
              label="Key Features (one per line)"
              rows={4}
              required
              error={errors.keyFeaturesText?.message}
              {...register('keyFeaturesText')}
            />
            <Textarea
              label="Service Inclusions (one per line)"
              rows={4}
              required
              error={errors.inclusionsText?.message}
              {...register('inclusionsText')}
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editingService ? 'Save Changes' : 'Create Service'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => {
          if (toggleTarget) {
            toggleMutation.mutate({ id: toggleTarget.id, isActive: !toggleTarget.isActive });
          }
        }}
        title={toggleTarget?.isActive ? 'Deactivate Service?' : 'Activate Service?'}
        description={`Confirm visibility update for "${toggleTarget?.name}". Inactive services are hidden from the public catalog.`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        isLoading={toggleMutation.isPending}
      />
    </div>
  );
};
