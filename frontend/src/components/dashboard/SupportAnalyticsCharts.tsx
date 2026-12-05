import React from 'react';
import {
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

interface SliceEntry {
  name: string;
  value: number;
  color: string;
}

const TRACK_RING = [{ name: 'Track', value: 1 }];

export const SupportAnalyticsCharts: React.FC<SupportAnalyticsChartsProps> = ({
  queue,
  sessions,
}) => {
  const allItems = [...queue, ...sessions];
  const pendingCount = queue.length;
  const activeCount = sessions.filter((s) => s.status === 'ACTIVE').length;
  const closedCount = sessions.filter((s) => s.status === 'CLOSED').length;

  const statusSlices: SliceEntry[] = [
    { name: 'Pending', value: pendingCount, color: '#D97706' },
    { name: 'Active', value: activeCount, color: '#2563EB' },
    { name: 'Completed', value: closedCount, color: '#059669' },
  ];
  const activeStatusData = statusSlices.filter((d) => d.value > 0);
  const totalStatus = pendingCount + activeCount + closedCount;

  const categorySlices: SliceEntry[] = [
    {
      name: 'PRINTER',
      value: allItems.filter((i) => i.category === 'PRINTER').length,
      color: '#3730A3',
    },
    {
      name: 'SERVER',
      value: allItems.filter((i) => i.category === 'SERVER').length,
      color: '#0F766E',
    },
    {
      name: 'WIFI',
      value: allItems.filter((i) => i.category === 'WIFI').length,
      color: '#B45309',
    },
  ];
  const activeCategoryData = categorySlices.filter((d) => d.value > 0);

  const modeBars = [
    {
      mode: 'Voice',
      count: allItems.filter((i) => i.mode === 'VOICE').length,
      color: '#4338CA',
    },
    {
      mode: 'Screen Share',
      count: allItems.filter((i) => i.mode === 'SCREEN_SHARE').length,
      color: '#2563EB',
    },
    {
      mode: 'Remote',
      count: allItems.filter((i) => i.mode === 'REMOTE_ACCESS').length,
      color: '#059669',
    },
  ];

  const diagnosedCount = sessions.filter((s) => Boolean(s.diagnosis?.trim())).length;
  const diagnosisRate = sessions.length > 0 ? Math.round((diagnosedCount / sessions.length) * 100) : 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Panel 1: Session Lifecycle Telemetry */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-subtle">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Telemetry 01
            </p>
            <h2 className="mt-1 font-display text-sm font-bold text-[#0B1B35]">
              Session Status Breakdown
            </h2>
          </div>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0B1B35]">
            {totalStatus} Total
          </span>
        </div>

        <div className="relative mt-5 h-[188px] w-full min-w-0">
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-3xl font-bold tracking-tight text-[#0B1B35] tabular-nums">
              {totalStatus}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              Sessions
            </span>
          </div>

          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={TRACK_RING}
                dataKey="value"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={78}
                fill="#EEF2F6"
                strokeWidth={0}
                isAnimationActive={false}
              />
              {activeStatusData.length > 0 && (
                <Pie
                  data={activeStatusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={78}
                  paddingAngle={activeStatusData.length > 1 ? 4 : 0}
                  strokeWidth={0}
                >
                  {activeStatusData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              )}
              {activeStatusData.length > 0 && (
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#E2E8F0',
                    fontSize: '12px',
                    boxShadow: '0 8px 20px -6px rgba(11,27,53,0.12)',
                  }}
                />
              )}
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-xs">
          {statusSlices.map((item) => {
            const pct = totalStatus > 0 ? Math.round((item.value / totalStatus) * 100) : 0;
            return (
              <div key={item.name} className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-slate-700">{item.name}</span>
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span className="text-[11px] text-slate-400">{pct}%</span>
                  <span className="font-bold text-[#0B1B35]">{item.value}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Panel 2: Category Distribution Telemetry */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-subtle">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
              Telemetry 02
            </p>
            <h2 className="mt-1 font-display text-sm font-bold text-[#0B1B35]">
              Support Categories
            </h2>
          </div>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0B1B35]">
            {allItems.length} Tickets
          </span>
        </div>

        <div className="relative mt-5 h-[188px] w-full min-w-0">
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-3xl font-bold tracking-tight text-[#0B1B35] tabular-nums">
              {allItems.length}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              Tickets
            </span>
          </div>

          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={TRACK_RING}
                dataKey="value"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={78}
                fill="#EEF2F6"
                strokeWidth={0}
                isAnimationActive={false}
              />
              {activeCategoryData.length > 0 && (
                <Pie
                  data={activeCategoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={78}
                  paddingAngle={activeCategoryData.length > 1 ? 4 : 0}
                  strokeWidth={0}
                >
                  {activeCategoryData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              )}
              {activeCategoryData.length > 0 && (
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#E2E8F0',
                    fontSize: '12px',
                    boxShadow: '0 8px 20px -6px rgba(11,27,53,0.12)',
                  }}
                />
              )}
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-xs">
          {categorySlices.map((item) => {
            const pct = allItems.length > 0 ? Math.round((item.value / allItems.length) * 100) : 0;
            return (
              <div key={item.name} className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-slate-700">{item.name}</span>
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span className="text-[11px] text-slate-400">{pct}%</span>
                  <span className="font-bold text-[#0B1B35]">{item.value}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Panel 3: Channel Telemetry & Diagnosis Readiness */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-subtle">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#3730A3]">
              Telemetry 03
            </p>
            <h2 className="mt-1 font-display text-sm font-bold text-[#0B1B35]">
              Assistance Modes
            </h2>
          </div>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0B1B35]">
            {diagnosedCount}/{sessions.length} Diagnosed
          </span>
        </div>

        <div className="mt-5 h-[198px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={modeBars} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="mode"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(241, 245, 249, 0.6)' }}
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#E2E8F0',
                  fontSize: '12px',
                  boxShadow: '0 8px 20px -6px rgba(11,27,53,0.12)',
                }}
              />
              <Bar
                dataKey="count"
                name="Sessions"
                barSize={28}
                radius={[6, 6, 0, 0]}
                background={{ fill: '#EEF2F6', radius: 6 }}
              >
                {modeBars.map((bar) => (
                  <Cell key={bar.mode} fill={bar.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600">Diagnosis &amp; Invoice Readiness</span>
            <span className="font-mono font-bold text-[#0B1B35] tabular-nums">
              {diagnosisRate}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
              style={{ width: `${diagnosisRate}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
