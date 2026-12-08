import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Info, Lock, Mail, ShieldCheck } from 'lucide-react';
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

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const setAdminUser = useAppStore((s) => s.setAdminUser);
  const sessionExpired = useAppStore((s) => s.adminSessionExpired);

  const expectedRole: StaffRole | undefined =
    location.pathname.includes('/employee') || location.pathname.includes('/technician')
      ? 'AGENT'
      : location.pathname.includes('/super-tech')
        ? 'SUPER_TECHNICIAN'
        : undefined;

  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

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
        expectedRole,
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
    <div className="fixed inset-0 flex h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#F4F7FB] px-4">
      {/* Subtle architectural background grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.035)_1px,transparent_1px)] bg-[size:48px_48px]"
      />
      <div aria-hidden="true" className="login-atmosphere pointer-events-none absolute inset-0 overflow-hidden">
        <span className="login-orb login-orb--large motion-safe:animate-[loginFloat_16s_ease-in-out_infinite]" />
        <span className="login-orb login-orb--medium motion-safe:animate-[loginFloat_20s_ease-in-out_infinite]" />
        <span className="login-orb login-orb--small motion-safe:animate-[loginFloat_12s_ease-in-out_infinite]" />
        <span className="login-orbit login-orbit--one motion-safe:animate-[loginOrbit_28s_linear_infinite]" />
        <span className="login-orbit login-orbit--two motion-safe:animate-[loginOrbit_36s_linear_infinite_reverse]" />
      </div>

      {/* Top Back to Website Navigation */}
      <div className="absolute left-5 top-5 z-20 sm:left-8 sm:top-7">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/90 px-4 py-2 text-xs font-semibold text-slate-600 shadow-2xs backdrop-blur-sm transition-all hover:border-slate-300 hover:text-[#0B1B35]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Website</span>
        </Link>
      </div>

      {/* Centered Enterprise Login Card */}
      <div className="relative z-10 w-full max-w-[430px]">
        <div className="rounded-[26px] border border-slate-200/90 bg-white p-7 shadow-[0_24px_64px_-20px_rgba(15,23,42,0.14),0_4px_18px_-4px_rgba(37,99,235,0.07)] sm:p-9">
          <div className="flex flex-col items-center text-center">
            <Link to="/" aria-label="Novaline Labs Home" className="inline-flex justify-center">
              <BrandLogo />
            </Link>

            <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-[#0F172A]">
              Welcome back
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">Sign in to your operations portal</p>
          </div>

          {sessionExpired && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"
            >
              Your previous session expired. Please sign in again.
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
            >
              {authError}
            </div>
          )}

          {env.useMockApi && (
            <div className="mt-5 space-y-1.5 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-slate-700">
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

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700">
                Corporate Email <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="admin-email"
                  type="email"
                  placeholder="name@novalinelabs.com"
                  aria-invalid={Boolean(errors.email)}
                  className="block w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#2563EB]/15"
                  {...register('email')}
                />
              </div>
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
                <Lock
                  className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  aria-invalid={Boolean(errors.password)}
                  className="block w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#2563EB]/15"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 p-1 text-slate-400 transition-colors hover:text-slate-700"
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

            <label className="flex cursor-pointer items-center gap-2 pt-0.5">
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
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(37,99,235,0.55)] transition-all hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <span>{isSubmitting ? 'Signing In...' : 'Login'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <p className="mt-5 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>Secure access for authorised Novaline Labs personnel</span>
          </p>
        </div>
      </div>
    </div>
  );
};
