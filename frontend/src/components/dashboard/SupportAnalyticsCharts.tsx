import { useId, useState } from 'react';
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface DashboardSessionItem {
  id: string;
  status: string;
  category: string;
  mode: string;
  diagnosis: string | null;
  issue?: string;
  createdAt?: string;
  closedAt?: string | null;
  customer?: { customerNumber?: number | null };
}

const statuses = [
  { key: 'PENDING', label: 'Pending', color: '#e29a42' },
  { key: 'ACTIVE', label: 'Active', color: '#526bff' },
  { key: 'CLOSED', label: 'Completed', color: '#24a88c' },
];
const channels = [
  { key: 'VOICE', label: 'Voice' },
  { key: 'SCREEN_SHARE', label: 'Screen share' },
  { key: 'REMOTE_ACCESS', label: 'Remote access' },
  { key: 'OTHER', label: 'Other' },
];
const card = 'min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6';
const pill = 'rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 aria-pressed:border-indigo-500 aria-pressed:bg-indigo-50';

export function SupportAnalyticsCharts({ queue, sessions, onInspect }: { queue: DashboardSessionItem[]; sessions: DashboardSessionItem[]; onInspect: (id: string) => void }) {
  const [status, setStatus] = useState('');
  const [channel, setChannel] = useState('');
  const [limit, setLimit] = useState(5);
  const records = [...new Map([...queue, ...sessions].map((record) => [record.id, record])).values()];
  const channelOf = (record: DashboardSessionItem) =>
    channels.some((entry) => entry.key === record.mode) ? record.mode : 'OTHER';
  const gradient = useId();
  const statusCounts = statuses.map((entry) => ({
    ...entry, count: records.filter((r) => r.status === entry.key && (!channel || channelOf(r) === channel)).length,
  }));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const activity = Array.from({ length: 14 }, (_, index) => {
    const start = new Date(today);
    start.setDate(today.getDate() - 13 + index);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    const inDay = (timestamp?: string | null) => {
      const time = timestamp ? Date.parse(timestamp) : NaN;
      return time >= +start && time < +end;
    };
    const filtered = records.filter((record) => (!channel || channelOf(record) === channel) && (!status || record.status === status));
    return {
      day: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      opened: filtered.filter((record) => inDay(record.createdAt)).length,
      completed: filtered.filter((record) => record.status === 'CLOSED' && inDay(record.closedAt)).length,
    };
  });
  const bars = channels.map((entry) => ({
    ...entry, count: records.filter((r) => channelOf(r) === entry.key && (!status || r.status === status)).length,
  }));
  const visible = records.filter((r) => (!status || r.status === status) && (!channel || channelOf(r) === channel));

  function selectStatus(key: string) {
    setStatus((current) => current === key ? '' : key);
    setLimit(5);
  }

  function selectChannel(key: string) {
    setChannel((current) => current === key ? '' : key);
    setLimit(5);
  }

  return (
    <section aria-label="Support analytics" className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 px-6 py-5 text-white">
        <div>
          <h2 className="text-xl font-bold tracking-tight !text-white">Support analytics</h2>
          <p className="mt-1 text-sm text-indigo-100">Select a status or channel to explore its cases.</p>
        </div>
        {(status || channel) && <button type="button" onClick={() => { setStatus(''); setChannel(''); setLimit(5); }}
          className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-indigo-800">Clear filters</button>}
      </header>
      <div className="grid gap-4 xl:grid-cols-2">
        <article className={card}>
          <h3 className="font-semibold text-slate-950">Case activity · Last 14 days</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={activity} margin={{ left: -18, right: 8, top: 10 }}>
                <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7260ff" stopOpacity={0.54} />
                  <stop offset="100%" stopColor="#7260ff" stopOpacity={0.08} />
                </linearGradient></defs>
                <CartesianGrid stroke="#edf0f6" vertical={false} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} minTickGap={16} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend iconType="circle" />
                <Area name="Opened" type="monotone" dataKey="opened" stroke="#7260ff" strokeWidth={3} fill={`url(#${gradient})`} />
                <Line name="Completed" type="monotone" dataKey="completed" stroke="#00b9e5" strokeWidth={3} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2">
            {statusCounts.map((entry) => <button key={entry.key} type="button" aria-pressed={status === entry.key} className={pill}
              onClick={() => selectStatus(entry.key)}><span aria-hidden="true" className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: entry.color }} />{entry.label} {entry.count}</button>)}
          </div>
        </article>
        <article className={card}>
          <h3 className="font-semibold text-slate-950">Cases by support channel</h3>
          <div className="h-56 pt-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bars} margin={{ left: -18, right: 6, top: 8 }}>
                <CartesianGrid strokeDasharray="4 5" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: '#eef2ff' }} />
                <Bar name="Cases" dataKey="count" maxBarSize={54} radius={[7,7,0,0]} onClick={(_, index) => selectChannel(bars[index].key)}>
                  {bars.map((entry) => <Cell key={entry.key} fill="#80c8ed"
                    fillOpacity={!channel || channel === entry.key ? 1 : 0.25} className="cursor-pointer" />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2">
            {bars.map((entry) => <button key={entry.key} type="button" aria-pressed={channel === entry.key} className={pill}
              onClick={() => selectChannel(entry.key)}>{entry.label} {entry.count}</button>)}
          </div>
        </article>
      </div>
      <article className={card}>
        <h3 aria-live="polite" className="font-semibold text-slate-950">Matching cases <span className="text-indigo-700">{visible.length}</span></h3>
        {!visible.length && <p className="mt-3 text-sm text-slate-600">No matching cases.</p>}
        <ul className="mt-2 divide-y divide-slate-100">
          {visible.slice(0, limit).map((record) => (
            <li key={record.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div><button type="button" className="text-left font-medium text-indigo-700 hover:underline" onClick={() => onInspect(record.id)}>{record.issue || record.category || 'Support case'}</button>
                <p className="text-xs text-slate-500">{record.customer?.customerNumber ? 'Customer #' + record.customer.customerNumber : 'Case ' + record.id.slice(0, 8)}</p></div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">{statuses.find((entry) => entry.key === record.status)?.label ?? record.status}</span>
            </li>
          ))}
        </ul>
        {visible.length > limit && <button type="button" onClick={() => setLimit((count) => count + 10)} className="mt-3 text-sm font-semibold text-indigo-700 hover:underline">Show more cases</button>}
      </article>
    </section>
  );
}
