import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Briefcase,
  Eye,
  EyeOff,
  Headphones,
  Info,
  Shield,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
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
    subtitle: 'Assigned support calls & invoices',
    icon: Briefcase,
  },
  {
    id: 'ADMIN',
    label: 'Admin',
    subtitle: 'Queue dispatch & full operations',
    icon: Shield,
  },
  {
    id: 'SUPER_TECHNICIAN',
    label: 'Super Tech',
    subtitle: 'Assigned escalation calls',
    icon: Headphones,
  },
];

const PREVIEW_ROWS = [
  { id: '#1000412', issue: 'Network Printer Spooler', badge: 'ACTIVE', badgeClass: 'bg-blue-50 text-[#2563EB]' },
  { id: '#1000415', issue: 'Production Server Pool', badge: 'PENDING', badgeClass: 'bg-amber-50 text-[#D97706]' },
  { id: '#1000418', issue: 'Office VLAN & Wi-Fi', badge: 'PAID', badgeClass: 'bg-emerald-50 text-[#059669]' },
  { id: '#1000421', issue: 'SSL & Reverse Proxy', badge: 'ACTIVE', badgeClass: 'bg-blue-50 text-[#2563EB]' },
] as const;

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
    <div className="h-[100dvh] w-full overflow-y-auto bg-white lg:overflow-hidden">
      <div className="grid min-h-full w-full grid-cols-1 lg:h-full lg:grid-cols-12">
        {/* LEFT FULL-HEIGHT SHOWCASE PANEL */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-[#3B82F6] via-[#2F6FED] to-[#2563EB] p-10 text-white lg:col-span-6 lg:flex xl:p-12">
            <div className="relative z-10 text-center">
              <h2 className="font-display text-[26px] font-semibold leading-tight tracking-tight text-white">
                Streamline your support
              </h2>
              <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-blue-100">
                Manage customer requests, live diagnostics, and invoices effortlessly from one
                unified operations portal.
              </p>
            </div>

            {/* MINIATURE FLOATING PORTAL PREVIEW MATCHING TEMPLATE */}
            <div className="relative my-8 flex items-center justify-center" aria-hidden="true">
              {/* Left Tilted Mini Sidebar */}
              <div className="relative z-20 -mr-5 mt-8 w-24 -rotate-3 rounded-xl border border-white/60 bg-white p-2.5 text-slate-700 shadow-[0_20px_40px_-12px_rgba(11,27,53,0.4)]">
                <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />
                  <span className="text-[8px] font-bold text-[#0B1B35]">Lin &amp; S</span>
                </div>
                <div className="mt-2 space-y-1.5">
                  <div className="rounded bg-[#2563EB] px-1.5 py-1 text-[7px] font-semibold text-white">
                    Dashboard
                  </div>
                  <div className="px-1.5 py-0.5 text-[7px] text-slate-400">Queue</div>
                  <div className="px-1.5 py-0.5 text-[7px] text-slate-400">Calls</div>
                  <div className="px-1.5 py-0.5 text-[7px] text-slate-400">Invoices</div>
                  <div className="px-1.5 py-0.5 text-[7px] text-slate-400">Roster</div>
                </div>
              </div>

              {/* Right Tilted Mini CRM Table Card */}
              <div className="relative z-10 w-72 rotate-1 rounded-xl border border-white/70 bg-white p-3.5 text-slate-800 shadow-[0_24px_50px_-14px_rgba(11,27,53,0.45)]">
                <div className="grid grid-cols-3 gap-2 border-b border-slate-100 pb-2.5">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-[7px] uppercase text-slate-400">Pending</p>
                    <p className="mt-0.5 font-mono text-xs font-bold text-[#0B1B35]">04</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-[7px] uppercase text-slate-400">Active</p>
                    <p className="mt-0.5 font-mono text-xs font-bold text-[#2563EB]">09</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-[7px] uppercase text-slate-400">Settled</p>
                    <p className="mt-0.5 font-mono text-xs font-bold text-[#059669]">24</p>
                  </div>
                </div>

                <div className="mt-2.5 space-y-1.5">
                  <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">
                    Support Sessions
                  </p>
                  {PREVIEW_ROWS.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center justify-between rounded-md border border-slate-100 px-2 py-1.5"
                    >
                      <div>
                        <p className="font-mono text-[8px] font-bold text-[#0B1B35]">{row.id}</p>
                        <p className="text-[8px] text-slate-500">{row.issue}</p>
                      </div>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[7px] font-semibold ${row.badgeClass}`}
                      >
                        {row.badge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between border-t border-white/20 pt-4 text-[11px] text-blue-100">
              <span>Employee • Admin • Super Technician</span>
              <span className="font-mono">JWT Secured</span>
            </div>
          </div>

          {/* RIGHT FULL-HEIGHT CLEAN LOGIN PANEL */}
          <div className="flex flex-col justify-between bg-white px-6 py-6 sm:px-10 sm:py-8 lg:col-span-6 lg:h-full lg:px-14 lg:py-8">
            {/* TOP LEFT BRAND MARK */}
            <div className="flex items-center justify-between">
              <Link to="/" aria-label="Lin and S Corporation Home">
                <BrandLogo />
              </Link>
              <Link
                to="/"
                className="text-xs font-medium text-slate-400 transition-colors hover:text-[#0B1B35]"
              >
                Website
              </Link>
            </div>

            {/* FORM WORKSPACE */}
            <div className="mx-auto my-auto w-full max-w-sm py-4">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                  Staff Portal Login
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  Welcome back! Select your access portal and enter your credentials.
                </p>
              </div>

              {/* 3-PORTAL ROLE TABS */}
              <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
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
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all ${
                        active
                          ? 'bg-white text-[#2563EB] shadow-xs ring-1 ring-slate-200/80'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {selectedPortal !== 'ALL' && (
                <p className="mt-2.5 text-[11px] font-medium text-[#2563EB]">
                  {PORTAL_TABS.find((t) => t.id === selectedPortal)?.label} Portal —{' '}
                  {PORTAL_TABS.find((t) => t.id === selectedPortal)?.subtitle}
                </p>
              )}

              {sessionExpired && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"
                >
                  Your previous session expired. Please sign in again.
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
                >
                  {authError}
                </div>
              )}

              {env.useMockApi && (
                <div className="mt-4 space-y-1.5 rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-xs text-slate-700">
                  <div className="flex items-center gap-1.5 font-semibold text-[#0B1B35]">
                    <Info className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                    Demo Credentials (Mock Mode)
                  </div>
                  <p className="font-mono text-[11px] text-slate-600">
                    admin@linandscorp.example.com / AdminDemo@2026
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setValue('email', 'admin@linandscorp.example.com');
                      setValue('password', 'AdminDemo@2026');
                    }}
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    Fill Demo Credentials
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700">
                    Corporate Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    placeholder="name@linandscorporation.com"
                    aria-invalid={Boolean(errors.email)}
                    className="block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-3 focus:ring-[#2563EB]/15"
                    {...register('email')}
                  />
                  {errors.email && (
                    <p role="alert" className="text-xs font-medium text-red-600">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      aria-invalid={Boolean(errors.password)}
                      className="block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-3 focus:ring-[#2563EB]/15"
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2.5 p-1 text-slate-400 hover:text-slate-700"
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

                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                    {...register('rememberSession')}
                  />
                  <span className="text-xs text-slate-600">Remember active browser session</span>
                </label>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 disabled:opacity-60"
                >
                  <span>{isSubmitting ? 'Signing In...' : 'Login'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </div>

            <p className="text-center text-[11px] text-slate-400 lg:text-left">
              Authorized Lin &amp; S Corporation personnel only.
            </p>
          </div>
      </div>
    </div>
  );
};
