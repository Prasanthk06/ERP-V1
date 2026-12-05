import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Briefcase, Eye, EyeOff, Headphones, Info, Lock, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { env } from '@/config/env';
import { adminLoginSchema, type AdminLoginFormValues } from '@/schemas/forms.schema';
import {
  authService,
  getPortalDashboardPath,
  type StaffRole,
} from '@/services/auth.service';
import { useAppStore } from '@/store/useAppStore';

type PortalTab = 'ALL' | StaffRole;

const PORTAL_TABS: Array<{
  id: PortalTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'AGENT',
    label: 'Employee',
    subtitle: 'Claim queue & assist assigned clients',
    icon: Briefcase,
  },
  {
    id: 'ADMIN',
    label: 'Admin',
    subtitle: 'Assign employees & manage full platform',
    icon: Shield,
  },
  {
    id: 'SUPER_TECHNICIAN',
    label: 'Super Tech',
    subtitle: 'Join any active escalated call',
    icon: Headphones,
  },
];

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const setAdminUser = useAppStore((s) => s.setAdminUser);
  const sessionExpired = useAppStore((s) => s.adminSessionExpired);

  const defaultTab: PortalTab =
    location.pathname.includes('/employee') || location.pathname.includes('/technician')
      ? 'AGENT'
      : location.pathname.includes('/super-tech')
        ? 'SUPER_TECHNICIAN'
        : 'ALL';

  const [selectedPortal, setSelectedPortal] = useState<PortalTab>(defaultTab);
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedPortal(defaultTab);
  }, [defaultTab]);

  const fromPath = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AdminLoginFormValues>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberSession: false,
    },
  });

  const onSubmit = async (values: AdminLoginFormValues) => {
    setAuthError(null);
    try {
      const response = await authService.login({
        ...values,
        expectedRole: selectedPortal === 'ALL' ? undefined : selectedPortal,
      });
      setAdminUser(response.user);
      toast.success(`Authenticated as ${response.user.name}`);
      const target = fromPath || getPortalDashboardPath(response.user);
      navigate(target, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setAuthError(msg);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F1F4F8] px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link to="/" aria-label="Lin and S Corporation Home">
            <BrandLogo />
          </Link>
          <h1 className="mt-6 font-display text-2xl font-bold text-[#0B1B35]">
            Staff &amp; Support Operations Login
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Select your access portal: Employee, Admin, or Super Technician.
          </p>
        </div>

        {/* 3-PORTAL ROLE SELECTOR */}
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-subtle">
          {PORTAL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = selectedPortal === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedPortal((prev) => (prev === tab.id ? 'ALL' : tab.id));
                  setAuthError(null);
                }}
                className={`flex flex-col items-center rounded-lg px-2 py-2.5 text-center transition-colors ${
                  active
                    ? 'bg-[#0B1B35] text-white'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B1B35]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="mt-1 text-xs font-semibold">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-card">
          {selectedPortal !== 'ALL' && (
            <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-[#0B1B35]">
              Signing into:{' '}
              <strong>
                {PORTAL_TABS.find((t) => t.id === selectedPortal)?.label} Portal
              </strong>{' '}
              — {PORTAL_TABS.find((t) => t.id === selectedPortal)?.subtitle}
            </div>
          )}

          {sessionExpired && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"
            >
              Your previous session expired. Please sign in again.
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
            >
              {authError}
            </div>
          )}

          {env.useMockApi && (
            <div className="mb-5 space-y-2 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-navy-900">
              <div className="flex items-center gap-1.5 font-semibold">
                <Info className="h-4 w-4 text-corporate-blue" aria-hidden="true" />
                Demonstration Credentials (Mock Mode)
              </div>
              <p className="text-slate-600">
                Email: <code className="font-mono">admin@linandscorp.example.com</code>
                <br />
                Password: <code className="font-mono">AdminDemo@2026</code>
              </p>
              <button
                type="button"
                onClick={() => {
                  setValue('email', 'admin@linandscorp.example.com');
                  setValue('password', 'AdminDemo@2026');
                }}
                className="font-semibold text-corporate-blue hover:underline"
              >
                Fill Demo Credentials
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <Input
              label="Corporate Email"
              type="email"
              placeholder="name@linandscorporation.com"
              required
              error={errors.email?.message}
              {...register('email')}
            />

            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="block text-sm font-medium text-navy-900">
                Password <span className="text-red-600">*</span>
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter password"
                  aria-invalid={Boolean(errors.password)}
                  className="block w-full rounded-sm border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-corporate-charcoal focus:border-corporate-blue focus:outline-none focus:ring-2 focus:ring-corporate-blue/15"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 p-1 text-slate-500 hover:text-navy-900"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {errors.password.message}
                </p>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                className="h-4 w-4 rounded-sm border-slate-300 text-navy-900"
                {...register('rememberSession')}
              />
              <span className="text-xs text-slate-600">Remember active browser session</span>
            </label>

            <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Sign In to Portal</span>
            </Button>
          </form>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs text-slate-500">
          <Link to="/employee/login" className="hover:text-[#0B1B35] hover:underline">
            Employee Login
          </Link>
          <span>•</span>
          <Link to="/admin/login" className="hover:text-[#0B1B35] hover:underline">
            Admin Login
          </Link>
          <span>•</span>
          <Link to="/super-tech/login" className="hover:text-[#0B1B35] hover:underline">
            Super Technician Login
          </Link>
        </div>
      </div>
    </div>
  );
};
