import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  DollarSign,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorState } from '@/components/common/StateFeedback';
import { OnboardingStatusBadge, PaymentStatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDate } from '@/utils/formatters';
import type { ListQueryParams } from '@/types/api.types';

export const AdminDashboardPage: React.FC = () => {
  const [dateRange, setDateRange] = useState<NonNullable<ListQueryParams['dateRange']>>('30d');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-dashboard', dateRange],
    queryFn: () => adminService.getDashboardMetrics(dateRange),
  });

  if (isLoading) {
    return <LoadingSpinner label="Loading CRM executive analytics..." />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        description={error instanceof Error ? error.message : 'Unable to fetch dashboard analytics.'}
        onRetry={() => refetch()}
      />
    );
  }

  const kpiCards = [
    { label: 'Total Customers', value: data.kpis.totalCustomers, icon: Users },
    { label: 'Total Orders', value: data.kpis.totalOrders, icon: ShoppingBag },
    {
      label: 'Total Revenue',
      value: formatCurrency(data.kpis.totalRevenue, data.kpis.currency),
      icon: DollarSign,
    },
    { label: 'Successful Payments', value: data.kpis.successfulPayments, icon: CheckCircle2 },
    { label: 'Pending Payments', value: data.kpis.pendingPayments, icon: CreditCard },
    { label: 'Completed Onboarding', value: data.kpis.completedOnboarding, icon: ClipboardList },
    { label: 'Pending Onboarding', value: data.kpis.pendingOnboarding, icon: Clock },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-navy-900">CRM Executive Overview</h1>
            {data.isMockData && <Badge variant="warning">Demonstration Metrics</Badge>}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Operational summary across customer acquisition, verified payments, and onboarding
            completion.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="dashboard-date-range" className="text-xs font-medium text-slate-600">
            Date Range:
          </label>
          <select
            id="dashboard-date-range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as NonNullable<ListQueryParams['dateRange']>)}
            className="rounded-sm border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-navy-900"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Recorded Periods</option>
          </select>
        </div>
      </div>

      {/* 7 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="border border-slate-200 bg-white p-4 shadow-subtle">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </span>
                <Icon className="h-4 w-4 text-corporate-blue" aria-hidden="true" />
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-navy-900 tabular-nums">
                {kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 border border-slate-200 bg-white p-5 shadow-subtle">
          <h2 className="font-display text-sm font-bold text-navy-900">Revenue Analytics</h2>
          <p className="text-xs text-slate-500">Verified order volume across periods</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenueSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#0B1B35"
                  fill="#EFF6FF"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 border border-slate-200 bg-white p-5 shadow-subtle">
          <h2 className="font-display text-sm font-bold text-navy-900">Customer Growth</h2>
          <p className="text-xs text-slate-500">Total clients vs. completed onboarding</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.customerGrowthSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="customers" fill="#0B1B35" name="Customers" />
                <Bar dataKey="onboarded" fill="#1D4ED8" name="Onboarded" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 border border-slate-200 bg-white p-5 shadow-subtle">
          <h2 className="font-display text-sm font-bold text-navy-900">Payment Distribution</h2>
          <p className="text-xs text-slate-500">Status breakdown</p>
          <div className="mt-4 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.paymentDistribution}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={42}
                  outerRadius={70}
                  paddingAngle={3}
                >
                  {data.paymentDistribution.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1">
            {data.paymentDistribution.map((item) => (
              <div key={item.status} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.status}
                </span>
                <span className="font-semibold text-navy-900">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Lists */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="border border-slate-200 bg-white p-5 shadow-subtle">
          <h2 className="font-display text-sm font-bold text-navy-900">Recent Transactions</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {data.recentTransactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <p className="font-semibold text-navy-900">{tx.customerName}</p>
                  <p className="font-mono text-[11px] text-slate-500">{tx.transactionId}</p>
                </div>
                <div className="text-right space-y-1">
                  <p className="font-semibold text-navy-900 tabular-nums">
                    {formatCurrency(tx.amount, tx.currency)}
                  </p>
                  <PaymentStatusBadge status={tx.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-5 shadow-subtle">
          <h2 className="font-display text-sm font-bold text-navy-900">Recent Customers</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {data.recentCustomers.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <p className="font-semibold text-navy-900">{c.fullName}</p>
                  <p className="text-slate-500">{c.companyName}</p>
                </div>
                <div className="text-right space-y-1">
                  <p className="text-[11px] text-slate-500">{formatDate(c.createdAt)}</p>
                  <OnboardingStatusBadge status={c.onboardingStatus} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-5 shadow-subtle">
          <h2 className="font-display text-sm font-bold text-navy-900">Recent Onboarding Activity</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {data.recentOnboarding.map((s) => (
              <div key={s.sessionId} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <p className="font-semibold text-navy-900">{s.companyName}</p>
                  <p className="text-slate-500">{s.serviceName}</p>
                </div>
                <div className="text-right space-y-1">
                  <p className="font-semibold text-navy-900 tabular-nums">{s.completionPercentage}%</p>
                  <OnboardingStatusBadge status={s.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
