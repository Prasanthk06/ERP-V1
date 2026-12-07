import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Printer, Server, Wifi } from 'lucide-react';

export interface DashboardSessionItem {
  id: string;
  status: string;
  category: string;
  mode: string;
  diagnosis: string | null;
}

interface SupportAnalyticsChartsProps {
  queue: DashboardSessionItem[];
  sessions: DashboardSessionItem[];
}

export const SupportAnalyticsCharts: React.FC<SupportAnalyticsChartsProps> = ({
  queue,
  sessions,
}) => {
  const allItems = [...queue, ...sessions];
  const activeCount = sessions.filter((s) => s.status === 'ACTIVE').length;
  const closedCount = sessions.filter((s) => s.status === 'CLOSED').length;

  const diagnosedCount = sessions.filter((s) => Boolean(s.diagnosis?.trim())).length;
  const diagnosisRate =
    sessions.length > 0 ? Math.round((diagnosedCount / sessions.length) * 100) : 0;

  const printerItems = allItems.filter((i) => i.category === 'PRINTER');
  const serverItems = allItems.filter((i) => i.category === 'SERVER');
  const wifiItems = allItems.filter((i) => i.category === 'WIFI');

  const modeBars = [
    {
      mode: 'Voice',
      count: allItems.filter((i) => i.mode === 'VOICE').length,
      color: '#3B82F6',
    },
    {
      mode: 'Screen',
      count: allItems.filter((i) => i.mode === 'SCREEN_SHARE').length,
      color: '#6366F1',
    },
    {
      mode: 'Remote',
      count: allItems.filter((i) => i.mode === 'REMOTE_ACCESS').length,
      color: '#10B981',
    },
  ];

  const categoryTrendData = [
    {
      stage: 'Printer',
      Active: printerItems.filter((i) => i.status === 'ACTIVE').length,
      Pending: printerItems.filter((i) => i.status === 'PENDING').length,
      Closed: printerItems.filter((i) => i.status === 'CLOSED').length,
    },
    {
      stage: 'Server',
      Active: serverItems.filter((i) => i.status === 'ACTIVE').length,
      Pending: serverItems.filter((i) => i.status === 'PENDING').length,
      Closed: serverItems.filter((i) => i.status === 'CLOSED').length,
    },
    {
      stage: 'Wi-Fi',
      Active: wifiItems.filter((i) => i.status === 'ACTIVE').length,
      Pending: wifiItems.filter((i) => i.status === 'PENDING').length,
      Closed: wifiItems.filter((i) => i.status === 'CLOSED').length,
    },
  ];

  const totalCategoryCount = Math.max(1, allItems.length);
  const printerShare = Math.round((printerItems.length / totalCategoryCount) * 100);
  const serverShare = Math.round((serverItems.length / totalCategoryCount) * 100);
  const wifiShare = Math.max(0, 100 - printerShare - serverShare);

  const categorySummaryRows = [
    {
      name: 'Printer Fleet',
      code: 'PRINTER',
      count: printerItems.length,
      pending: printerItems.filter((i) => i.status === 'PENDING').length,
      icon: Printer,
      iconBg: 'bg-rose-50 text-rose-500 border-rose-100',
    },
    {
      name: 'Server Runtime',
      code: 'SERVER',
      count: serverItems.length,
      pending: serverItems.filter((i) => i.status === 'PENDING').length,
      icon: Server,
      iconBg: 'bg-sky-50 text-sky-600 border-sky-100',
    },
    {
      name: 'Office Wi-Fi',
      code: 'WIFI',
      count: wifiItems.length,
      pending: wifiItems.filter((i) => i.status === 'PENDING').length,
      icon: Wifi,
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Support Channels Bar Chart */}
      <div className="flex flex-col justify-between rounded-[20px] border border-[#E8EDF4] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)] lg:col-span-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#0F172A]">
              Support Channels
            </h2>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
                {allItems.length}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                Live Distribution
              </span>
            </div>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8EDF4] bg-[#F8FAFC] text-slate-400">
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>

        <div className="mt-4 h-[150px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={modeBars} margin={{ top: 6, right: 6, left: -26, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="#F1F5F9" vertical={false} />
              <XAxis
                dataKey="mode"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#94A3B8' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(241, 245, 249, 0.5)' }}
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#E2E8F0',
                  fontSize: '12px',
                  boxShadow: '0 10px 25px -8px rgba(15,23,42,0.12)',
                }}
              />
              <Bar
                dataKey="count"
                name="Tickets"
                barSize={26}
                radius={[99, 99, 99, 99]}
                background={{ fill: '#F1F5F9', radius: 99 }}
              >
                {modeBars.map((bar) => (
                  <Cell key={bar.mode} fill={bar.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="bg-[#8B5CF6]" style={{ width: `${printerShare}%` }} />
            <div className="bg-[#10B981]" style={{ width: `${serverShare}%` }} />
            <div className="bg-[#F59E0B]" style={{ width: `${wifiShare}%` }} />
          </div>
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" /> Printer
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" /> Server
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Wi-Fi
            </span>
          </div>
        </div>
      </div>

      {/* Workload Performance Area Chart */}
      <div className="flex flex-col justify-between rounded-[20px] border border-[#E8EDF4] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)] lg:col-span-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#0F172A]">
              Performance &amp; Load
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Active vs Pending vs Closed trajectory
            </p>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8EDF4] bg-[#F8FAFC] text-slate-400">
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>

        <div className="mt-4 h-[168px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={categoryTrendData} margin={{ top: 10, right: 8, left: -26, bottom: 0 }}>
              <defs>
                <linearGradient id="activeAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="closedAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis
                dataKey="stage"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#94A3B8' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#E2E8F0',
                  fontSize: '12px',
                  boxShadow: '0 10px 25px -8px rgba(15,23,42,0.12)',
                }}
              />
              <Area
                type="monotone"
                dataKey="Active"
                stroke="#3B82F6"
                strokeWidth={2.5}
                fill="url(#activeAreaGrad)"
              />
              <Area
                type="monotone"
                dataKey="Closed"
                stroke="#10B981"
                strokeWidth={2}
                fill="url(#closedAreaGrad)"
              />
              <Area
                type="monotone"
                dataKey="Pending"
                stroke="#F59E0B"
                strokeWidth={2}
                fillOpacity={0}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex items-center justify-center gap-4 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#3B82F6]" /> Active
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" /> Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Pending
          </span>
        </div>
      </div>

      {/* Domain Breakdown + Diagnosis Gauge Card */}
      <div className="flex flex-col justify-between rounded-[20px] border border-[#E8EDF4] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.04)] lg:col-span-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#0F172A]">
              Domain &amp; Readiness
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {diagnosedCount}/{sessions.length} diagnosed ({diagnosisRate}%)
            </p>
          </div>
          <span className="rounded-full bg-[#EFF4FF] px-3 py-1 font-mono text-xs font-bold text-[#2563EB]">
            {diagnosisRate}% Ready
          </span>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {categorySummaryRows.map((row) => {
            const Icon = row.icon;
            return (
              <div key={row.code} className="grid grid-cols-12 items-center py-2.5 text-xs">
                <div className="col-span-6 flex items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${row.iconBg}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-semibold text-[#0F172A]">{row.name}</span>
                </div>
                <span className="col-span-3 text-right font-mono font-bold text-[#0F172A] tabular-nums">
                  {row.count}
                </span>
                <div className="col-span-3 flex items-center justify-end gap-1.5 text-[11px] font-medium">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      row.pending > 0 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  />
                  <span className={row.pending > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                    {row.pending > 0 ? `${row.pending} Queue` : 'Healthy'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
          <span>Active: {activeCount} • Closed: {closedCount}</span>
          <span className="font-mono font-semibold text-[#0F172A]">{allItems.length} Total</span>
        </div>
      </div>
    </div>
  );
};
