import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  axisTick,
  dayKey,
  type DayLevel,
  dayLevelColor,
  dayLevelLegend,
  dayLevelText,
  gridStroke,
  hoursBetween,
  isLate,
  lastDays,
  roundHours,
  shortDate,
  taskSplit,
  tooltipItemStyle,
  tooltipStyle,
} from '../../Common/chart';
import { BlockMeter, Legend, Panel, PercentRadar, Waffle } from '../../Common/charts';
import { Avatar, EmptyState, Loading } from '../../Common/ui';
import useAxiosHr from '../../URI/useAxiosHr';

interface Person {
  _id: string;
  name: string;
  department: string;
  role: string;
}
interface Task {
  _id: string;
  title: string;
  status: 'pending' | 'in-progress' | 'completed';
  dueDate: string;
  assignedTo: { name: string } | null;
}
interface SiteRecord {
  type: 'checklist' | 'jobReport';
  employee: { id: string };
  date: string;
  meta: { jobNumber: string; items?: Record<string, boolean>; startTime?: string; finishTime?: string };
}
interface Incident {
  _id: string;
  reporterName: string;
  severity: string;
  location: string;
  whatHappened: string;
  status: string;
  createdAt: string;
}

const base = '/dashboard/hr';
const DAYS = 14;
const CHECKS: [string, string][] = [
  ['ppeChecked', 'PPE'],
  ['vehicleChecked', 'Vehicle'],
  ['toolsChecked', 'Tools'],
  ['workAreaSafe', 'Work area'],
  ['firstAidAvailable', 'First aid'],
];

const HrDashboard = () => {
  const axiosHr = useAxiosHr();

  const people = useQuery<Person[]>({
    queryKey: ['all-users-dropdown'],
    queryFn: async () => (await axiosHr.get('/users/allUsers')).data.users,
  });
  const tasks = useQuery<Task[]>({
    queryKey: ['dashboard-tasks'],
    queryFn: async () => (await axiosHr.get('/tasks')).data,
  });
  const records = useQuery<SiteRecord[]>({
    queryKey: ['dashboard-records'],
    // The API caps each record type at 300, so 600 covers checklists and job reports together
    queryFn: async () => {
      const [checklists, reports] = await Promise.all(
        ['checklist', 'jobReport'].map((type) => axiosHr.get('/employee-records', { params: { type, limit: 300 } }))
      );
      return [...checklists.data.records, ...reports.data.records];
    },
  });
  const atWork = useQuery<number>({
    queryKey: ['clocked-in-now'],
    queryFn: async () => {
      const now = Date.now();
      const params = { from: new Date(now).toISOString(), to: new Date(now + 60_000).toISOString() };
      return (await axiosHr.get('/attendance', { params })).data.filter((s: { open: boolean }) => s.open).length;
    },
    refetchInterval: 60_000,
  });
  const incidents = useQuery<Incident[]>({
    queryKey: ['dashboard-incidents'],
    queryFn: async () => (await axiosHr.get('/incident-reports')).data,
  });

  const stats = useMemo(() => {
    const days = lastDays(DAYS).map((d) => ({ key: dayKey(d), date: d, label: shortDate(d), checklists: 0, reports: 0, hours: 0 }));
    const byKey = new Map(days.map((d) => [d.key, d]));
    const sent = new Map<string, DayLevel>(); // "employeeId day" -> level
    const ticks = CHECKS.map(() => 0);
    let checklists = 0;

    for (const r of records.data ?? []) {
      const key = dayKey(r.date);
      const day = byKey.get(key);
      if (!day) continue;
      const cell = `${r.employee.id} ${key}`;
      if (r.type === 'checklist') {
        day.checklists += 1;
        checklists += 1;
        CHECKS.forEach(([item], i) => (ticks[i] += r.meta.items?.[item] ? 1 : 0));
        sent.set(cell, sent.get(cell) ?? 1);
      } else {
        day.reports += 1;
        day.hours += hoursBetween(r.meta.startTime, r.meta.finishTime);
        sent.set(cell, 2);
      }
    }
    const crew = (people.data ?? [])
      .filter((p) => p.role === 'employee')
      .map((p) => ({ ...p, days: days.map((d): DayLevel => sent.get(`${p._id} ${d.key}`) ?? 0) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const safety = CHECKS.map(([, label], i) => ({ label, percent: checklists ? Math.round((ticks[i] / checklists) * 100) : 0 }));
    const sumHours = (from: number, to?: number) => roundHours(days.slice(from, to).reduce((sum, d) => sum + d.hours, 0));
    return { days, crew, safety, checklists, hoursThisWeek: sumHours(-7), hoursLastWeek: sumHours(0, -7) };
  }, [people.data, records.data]);

  if (people.isLoading || tasks.isLoading || records.isLoading || incidents.isLoading) return <Loading label="Loading today" />;
  if (people.isError || tasks.isError || records.isError || incidents.isError) {
    return (
      <div className="card">
        <EmptyState title="Could not load the dashboard" hint="Check that the server is running, then reload the page" />
      </div>
    );
  }

  const openTasks = (tasks.data ?? [])
    .filter((t) => t.status !== 'completed')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const openIncidents = (incidents.data ?? []).filter((i) => i.status === 'open');
  const { days, crew, safety, checklists, hoursThisWeek, hoursLastWeek } = stats;
  const missing = crew.filter((p) => p.days[DAYS - 1] === 0);
  const checkedIn = crew.length - missing.length;

  const figures = [
    { label: 'Checked in today', value: `${checkedIn}/${crew.length}`, note: `${days[DAYS - 2].checklists} checklists yesterday`, to: 'employee-records' },
    { label: 'Hours on site, last 7 days', value: hoursThisWeek, note: `${hoursLastWeek} in the 7 days before`, to: 'employee-records' },
    { label: 'Open tasks', value: openTasks.length, note: `${openTasks.filter(isLate).length} overdue`, to: 'quick-task' },
    { label: 'Open incidents', value: openIncidents.length, note: 'not resolved yet', to: 'employee-records' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Today on site</h1>
        <Link to={`${base}/attendance`} className="btn btn-sm btn-secondary">
          {atWork.data ?? 0} clocked in now
        </Link>
      </div>

      <div className="card grid grid-cols-2 lg:grid-cols-4">
        {figures.map((f, i) => (
          <Link
            key={f.label}
            to={`${base}/${f.to}`}
            className={`border-line p-5 transition-colors hover:bg-raised ${i % 2 ? 'border-l' : ''} ${i > 1 ? 'border-t lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}
          >
            <p className="text-ink-2">{f.label}</p>
            <p className="mt-2 text-4xl font-medium tracking-tight text-ink">{f.value}</p>
            <p className="mt-2 text-[13px] text-ink-3">{f.note}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Site paperwork"
          note={`Sent per day, last ${DAYS} days`}
          aside={
            <Legend
              items={[
                { label: 'Checklists', color: 'var(--chart-1)' },
                { label: 'Job reports', color: 'var(--chart-2)' },
              ]}
            />
          }
        >
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={days} barGap={2} barCategoryGap="24%" margin={{ top: 8, right: 12, bottom: 0, left: -32 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: 'var(--line-strong)' }} tickLine={false} minTickGap={16} dy={8} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipItemStyle} cursor={{ fill: 'var(--raised)' }} />
              <Bar name="Checklists" dataKey="checklists" fill="var(--chart-1)" maxBarSize={20} isAnimationActive={false} />
              <Bar name="Job reports" dataKey="reports" fill="var(--chart-2)" maxBarSize={20} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Safety checks" note={`Ticked on ${checklists} checklists, last ${DAYS} days`}>
          {checklists === 0 ? <EmptyState title="No checklists yet" /> : <PercentRadar data={safety} />}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Crew by day" note="Who sent what, today on the right" aside={<Legend items={dayLevelLegend} />}>
          {crew.length === 0 ? (
            <EmptyState title="No employees yet" hint="Add your first one in Manage employees" />
          ) : (
            <div className="max-h-[360px] overflow-auto">
              <table className="w-full sm:min-w-[560px] border-separate border-spacing-0.5">
                <thead>
                  <tr>
                    <th className="sticky top-0 bg-card" aria-label="Employee" />
                    {days.map((d, i) => (
                      <th
                        key={d.key}
                        title={d.label}
                        className={`sticky top-0 bg-card pb-1 font-mono text-xs font-normal ${i < DAYS - 7 ? 'hidden sm:table-cell' : ''} ${i === DAYS - 1 ? 'text-ink' : 'text-ink-3'}`}
                      >
                        {d.date.getDate()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {crew.map((p) => (
                    <tr key={p._id}>
                      <th className="w-28 max-w-28 truncate sm:w-40 sm:max-w-40 pr-3 text-left font-normal text-ink">{p.name}</th>
                      {p.days.map((level, i) => (
                        <td
                          key={days[i].key}
                          title={`${p.name}, ${days[i].label}: ${dayLevelText[level]}`}
                          className={`h-8 ${i < DAYS - 7 ? 'hidden sm:table-cell' : ''} ${dayLevelColor[level]}`}
                        >
                          <span className="sr-only">{dayLevelText[level]}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="No checklist today" note={`${checkedIn} of ${crew.length} are in`}>
          <BlockMeter done={checkedIn} total={crew.length} />
          {missing.length === 0 ? (
            <p className="mt-5 text-ink-2">Everyone has checked in</p>
          ) : (
            <ul className="mt-4 max-h-64 divide-y divide-line overflow-y-auto">
              {missing.map((p) => (
                <li key={p._id} className="flex h-12 items-center gap-3">
                  <Avatar name={p.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-ink">{p.name}</span>
                  <span className="text-[13px] text-ink-3">{p.department}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="All tasks" note="One square is one task">
          {tasks.data?.length ? <Waffle items={taskSplit(tasks.data)} /> : <EmptyState title="No tasks yet" />}
        </Panel>

        <Panel
          title="Due next"
          aside={
            <Link to={`${base}/quick-task`} className="text-[13px] font-medium text-accent-ink hover:underline">
              All tasks
            </Link>
          }
        >
          {openTasks.length === 0 ? (
            <EmptyState title="No open tasks" />
          ) : (
            <ul className="-my-3 divide-y divide-line">
              {openTasks.slice(0, 5).map((t) => (
                <li key={t._id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-ink">{t.title}</p>
                    <p className="mt-0.5 text-[13px] text-ink-3">{t.assignedTo?.name ?? 'Removed user'}</p>
                  </div>
                  <span className={`shrink-0 text-[13px] ${isLate(t) ? 'text-bad' : 'text-ink-2'}`}>
                    {isLate(t) ? 'Late, ' : ''}
                    {shortDate(t.dueDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Open incidents">
          {openIncidents.length === 0 ? (
            <EmptyState title="No open incidents" />
          ) : (
            <ul className="-my-3 divide-y divide-line">
              {openIncidents.slice(0, 4).map((i) => (
                <li key={i._id} className="py-3">
                  <div className="flex items-start justify-between gap-4">
                    <p className="line-clamp-2 text-ink">{i.whatHappened}</p>
                    <span className={`badge ${i.severity === 'High' || i.severity === 'Critical' ? 'bg-bad-soft text-bad' : ''}`}>{i.severity}</span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-ink-3">
                    {i.location} · {i.reporterName}, {shortDate(i.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
};

export default HrDashboard;
