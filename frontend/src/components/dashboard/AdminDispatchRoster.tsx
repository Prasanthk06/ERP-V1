import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Trash2, UserPlus, Users, Wrench, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/services/api';
import { formatCurrency } from '@/utils/formatters';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: 'AGENT' | 'SUPER_TECHNICIAN' | 'ADMIN';

  active: boolean;

  // Employee presence
  online?: boolean;
  presenceStatus?: 'ONLINE' | 'OFFLINE' | 'BUSY' | 'DISABLED';
  lastSeenAt?: string | null;

  maxConcurrentCalls: number;
  activeCallCount: number;

  completedProjects?: number;

  earnings?: Array<{
    currency: string;
    amount: number;
  }>;

  lastAssignedAt: string | null;

  availability:
    | 'AVAILABLE'
    | 'BUSY'
    | 'FULL'
    | 'INACTIVE';
}

interface AdminDispatchRosterProps {
  roster: StaffMember[];
  superTechnicianMode?: boolean;
}

const AVAILABILITY_STYLES: Record<StaffMember['availability'], string> = {
  AVAILABLE: 'border-emerald-200 bg-emerald-50 text-[#059669]',
  BUSY: 'border-amber-200 bg-amber-50 text-[#D97706]',
  FULL: 'border-red-200 bg-red-50 text-red-700',
  INACTIVE: 'border-slate-200 bg-slate-100 text-slate-500',
};

const PRESENCE_STYLES = {
  ONLINE: {
    label: 'Online',
    dot: 'bg-emerald-500',
    text: 'text-emerald-700',
    background: 'bg-emerald-50 border-emerald-200',
  },

  BUSY: {
    label: 'Busy',
    dot: 'bg-amber-500',
    text: 'text-amber-700',
    background: 'bg-amber-50 border-amber-200',
  },

  OFFLINE: {
    label: 'Offline',
    dot: 'bg-slate-400',
    text: 'text-slate-600',
    background: 'bg-slate-100 border-slate-200',
  },

  DISABLED: {
    label: 'Disabled',
    dot: 'bg-red-500',
    text: 'text-red-700',
    background: 'bg-red-50 border-red-200',
  },

  UNKNOWN: {
    label: 'Unknown',
    dot: 'bg-slate-400',
    text: 'text-slate-600',
    background: 'bg-slate-100 border-slate-200',
  },
};

export const AdminDispatchRoster: React.FC<AdminDispatchRosterProps> = ({ roster, superTechnicianMode = false }) => {
  const queryClient = useQueryClient();
  const techniciansEndpoint = superTechnicianMode ? '/super-tech/technicians' : '/admin/technicians';
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'AGENT' | 'SUPER_TECHNICIAN'>('AGENT');
  const [maxCalls, setMaxCalls] = useState(2);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const createStaffMutation = useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post(techniciansEndpoint, {
        name,
        email,
        password,
        role: superTechnicianMode ? 'AGENT' : role,
        maxConcurrentCalls: maxCalls,
      });
      return data.data;
    },
    onSuccess: async () => {
      toast.success('Staff account created successfully.');
      setName('');
      setEmail('');
      setPassword('');
      setShowCreateForm(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-dispatch-overview'] }),
        queryClient.invalidateQueries({ queryKey: [superTechnicianMode ? 'super-tech-employees' : 'admin-employees'] }),
      ]);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to create staff account.');
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      await apiClient.patch(`${techniciansEndpoint}/${id}`, { active });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-dispatch-overview'] }),
        queryClient.invalidateQueries({ queryKey: [superTechnicianMode ? 'super-tech-employees' : 'admin-employees'] }),
      ]);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to update availability.');
    },
  });

  const removeStaffMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${techniciansEndpoint}/${id}`);
    },
    onSuccess: async () => {
      toast.success('Employee removed from roster.');
      setConfirmRemoveId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-dispatch-overview'] }),
        queryClient.invalidateQueries({ queryKey: [superTechnicianMode ? 'super-tech-employees' : 'admin-employees'] }),
      ]);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to remove employee.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || password.length < 15) {
      toast.error('Enter name, valid email, and a password of at least 15 characters.');
      return;
    }
    createStaffMutation.mutate();
  };

  return (
    <section className="rounded-[20px] border border-[#E8EDF4] bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <Users className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1B35]">
               Employee &amp; Escalation Roster
            </h2>
            <p className="text-xs text-slate-500">
              Monitor employee availability and workload for manual support assignment
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
        >
          {showCreateForm ? (
            <>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{superTechnicianMode ? 'Add Employee' : 'Add Employee / Super Tech'}</span>
            </>
          )}
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleSubmit}
          className="grid gap-3 border-b border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1B35]"
            required
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1B35]"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (15+ chars)"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1B35]"
            required
          />
          <div className="flex gap-2">
            {!superTechnicianMode && (
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'AGENT' | 'SUPER_TECHNICIAN')}
                aria-label="Portal Role"
                className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-[#0B1B35]"
              >
                <option value="AGENT">Employee</option>
                <option value="SUPER_TECHNICIAN">Super Technician</option>
              </select>
            )}
            <input
              type="number"
              min={1}
              max={25}
              value={maxCalls}
              onChange={(e) => setMaxCalls(Number(e.target.value) || 2)}
              aria-label="Max concurrent calls"
              className="w-16 rounded-md border border-slate-300 bg-white px-2 py-2 text-xs text-[#0B1B35]"
            />
          </div>
          <button
            type="submit"
            disabled={createStaffMutation.isPending}
            className="rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {createStaffMutation.isPending ? 'Creating...' : 'Create Account'}
          </button>
        </form>
      )}

      <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
        {roster.map((member) => {
          const isSuper = member.role === 'SUPER_TECHNICIAN';

              const presenceStatus =
        !member.active
          ? 'DISABLED'
          : member.presenceStatus ??
            (member.online === true
              ? member.activeCallCount > 0
                ? 'BUSY'
                : 'ONLINE'
              : member.online === false
                ? 'OFFLINE'
                : 'UNKNOWN');

      const presence = PRESENCE_STYLES[presenceStatus];
          return (
            <div
              key={member.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-[#FAFBFD] p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-md border ${
                        isSuper
                          ? 'border-indigo-200 bg-indigo-50 text-[#3730A3]'
                          : 'border-blue-200 bg-blue-50 text-[#2563EB]'
                      }`}
                    >
                      {isSuper ? (
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-[#0B1B35]">{member.name}</p>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        {isSuper ? 'Super Technician' : 'Employee'}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="mt-2 truncate text-[11px] text-slate-500">{member.email}</p>
                {/* Employee live presence */}

                <div className="mt-3 flex flex-wrap items-center gap-2">

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${presence.background} ${presence.text}`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${presence.dot}`}
                    />

                    {presence.label}

                  </span>

                  <span className="text-[10px] text-slate-500">
                    {member.active
                      ? 'Account enabled'
                      : 'Account disabled'}
                  </span>

                </div>

                {presenceStatus === 'OFFLINE' && member.lastSeenAt && (
                  <p className="mt-1.5 text-[10px] text-slate-500">
                    Last seen: {new Date(member.lastSeenAt).toLocaleString()}
                  </p>
                )}

                <div className={`mt-3 grid ${superTechnicianMode ? 'grid-cols-1' : 'grid-cols-2'} gap-2 rounded-xl border border-[#E8EDF4] bg-white p-2.5 text-[11px]`}>
                  <div>
                    <p className="text-slate-400">Completed</p>
                    <p className="font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                      {member.completedProjects ?? 0} Projects
                    </p>
                  </div>
                  {!superTechnicianMode && <div className="text-right">
                    <p className="text-slate-500">Paid invoice revenue</p>
                    <p className="font-mono text-xs font-bold text-emerald-700 tabular-nums">
                      {member.earnings?.length
                        ? member.earnings.map(({ amount, currency }) => (
                            <span key={currency} className="block">{formatCurrency(amount, currency)} {currency}</span>
                          ))
                        : '0'}
                    </p>
                  </div>}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3">
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${AVAILABILITY_STYLES[member.availability]}`}
                >
                  {member.availability} ({member.activeCallCount}/{member.maxConcurrentCalls})
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={toggleStatusMutation.isPending}
                    onClick={() =>
                      toggleStatusMutation.mutate({ id: member.id, active: !member.active })
                    }
                    className="text-[11px] font-semibold text-slate-600 hover:text-[#0B1B35] underline"
                  >
                    {member.active ? 'Deactivate' : 'Activate'}
                  </button>

                  {confirmRemoveId === member.id ? (
                    <span className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={removeStaffMutation.isPending}
                        onClick={() => removeStaffMutation.mutate(member.id)}
                        className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-700"
                      >
                        Confirm removal
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="text-[10px] text-slate-400 hover:text-slate-700"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(member.id)}
                      aria-label={`Remove ${member.name}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
