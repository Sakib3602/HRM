import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FiCheck } from 'react-icons/fi';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  axisTick,
  dayKey,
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
import { Legend, Panel, Waffle } from '../../Common/charts';
import { EmptyState, JobTag, Loading } from '../../Common/ui';
import { clockTime, type Shift } from '../../Common/attendance';
import useAxiosEmployee from '../../URI/useAxiosEmployee';

interface Checklist {
  _id: string;
  jobNumber: string;
  siteAddress: string;
  submittedAt: string;
}
interface JobReport {
  _id: string;
  customerName: string;
  startTime: string;
  finishTime: string;
  createdAt: string;
}
interface Task {
  _id: string;
  title: string;
  status: 'pending' | 'in-progress' | 'completed';
  dueDate: string;
}
interface Meeting {
  _id: string;
  title: string;
  description: string;
  date: string;
  time: string;
}
interface Announcement {
  _id: string;
  title: string;
  description: string;
  createdAt: string;
}

const base = '/dashboard/employee';
const isToday = (d: string) => new Date(d).toDateString() === new Date().toDateString();
const clock = (d: string) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const meetingTime = (m: Meeting) => new Date(`${m.date.slice(0, 10)}T${m.time}`).getTime();

const Step = ({ n, done, title, detail, action }: { n: number; done: boolean; title: string; detail: ReactNode; action?: ReactNode }) => (
  <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-5">
    <span
      className={`flex size-8 shrink-0 items-center justify-center font-mono text-[13px] ${
        done ? 'bg-ok-soft text-ok' : 'border border-line-strong text-ink-2'
      }`}
    >
      {done ? <FiCheck size={16} aria-label="Done" /> : n}
    </span>
    <div className="min-w-0 flex-1">
      <p className="font-medium text-ink">{title}</p>
      <p className="mt-0.5 text-ink-2">{detail}</p>
    </div>
    {action}
  </li>
);

const EmDashboard = () => {
  const api = useAxiosEmployee();
  const [openedAt] = useState(() => Date.now());

  const checklists = useQuery<Checklist[]>({
    queryKey: ['day-checklists'],
    queryFn: async () => (await api.get('/checklists/my', { params: { page: 1, limit: 100 } })).data.checklists,
  });
  const reports = useQuery<JobReport[]>({
    queryKey: ['day-reports'],
    queryFn: async () => (await api.get('/job-reports/my')).data,
  });
  const tasks = useQuery<Task[]>({
    queryKey: ['my-tasks'],
    queryFn: async () => (await api.get('/tasks/my')).data,
  });
  const meetings = useQuery<Meeting[]>({
    queryKey: ['my-meetings'],
    queryFn: async () => (await api.get('/meetings/my')).data,
  });
  const news = useQuery<Announcement[]>({
    queryKey: ['announcements'],
    queryFn: async () => (await api.get('/announcements')).data,
  });

  const shift = useQuery<Shift | null>({
    queryKey: ['current-shift'],
    queryFn: async () => (await api.get('/attendance/current')).data.shift,
  });

  const all = [shift, checklists, reports, tasks, meetings, news];
  if (all.some((q) => q.isLoading)) return <Loading label="Loading your day" />;
  if (all.some((q) => q.isError)) {
    return (
      <div className="card">
        <EmptyState title="Could not load your day" hint="Check your connection, then reload the page" />
      </div>
    );
  }

  const checklist = checklists.data?.find((c) => isToday(c.submittedAt));
  const todaysReports = (reports.data ?? []).filter((r) => isToday(r.createdAt));
  const checklistDays = new Set((checklists.data ?? []).map((c) => dayKey(c.submittedAt)));
  const hoursByDay = new Map<string, number>();
  for (const r of reports.data ?? []) {
    const key = dayKey(r.createdAt);
    hoursByDay.set(key, (hoursByDay.get(key) ?? 0) + hoursBetween(r.startTime, r.finishTime));
  }
  const hours = lastDays(14).map((d) => ({ label: shortDate(d), hours: roundHours(hoursByDay.get(dayKey(d)) ?? 0) }));
  const weekHours = roundHours(hours.slice(-7).reduce((sum, d) => sum + d.hours, 0));

  // 12 calendar weeks, Sunday first, the last column is this week
  const calendar = lastDays(77 + new Date().getDay() + 1).map((d) => {
    const key = dayKey(d);
    return { key, label: shortDate(d), level: hoursByDay.has(key) ? 2 : checklistDays.has(key) ? 1 : 0 };
  });

  const openTasks = (tasks.data ?? [])
    .filter((t) => t.status !== 'completed')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcoming = (meetings.data ?? []).filter((m) => meetingTime(m) >= openedAt).sort((a, b) => meetingTime(a) - meetingTime(b));

  return (
    <div className="space-y-6">
      <h1 className="page-title">Your day</h1>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="card overflow-hidden">
            <div className="flex min-h-16 items-center justify-between gap-4 border-b border-line bg-raised px-6">
              <h2 className="text-base font-medium text-ink">Day sheet</h2>
              {checklist ? <JobTag>{checklist.jobNumber}</JobTag> : <span className="text-[13px] text-ink-2">No job number yet</span>}
            </div>
            <ol className="divide-y divide-line">
              <Step
                n={1}
                done={!!shift.data}
                title="Clock in"
                detail={shift.data ? `Started at ${clockTime(shift.data.clockInAt)}` : 'Show your face to start the day'}
                action={
                  <Link to={`${base}/clock-in-out`} className={`btn ${shift.data ? 'btn-secondary' : 'btn-primary'}`}>
                    {shift.data ? 'Clock out' : 'Clock in'}
                  </Link>
                }
              />
              <Step
                n={2}
                done={!!checklist}
                title="Daily checklist"
                detail={
                  checklist
                    ? `${checklist.siteAddress}, sent ${clock(checklist.submittedAt)}`
                    : 'Do this before you start. It gives you the job number'
                }
                action={
                  !checklist && (
                    <Link to={`${base}/checklist`} className={`btn ${shift.data ? 'btn-primary' : 'btn-secondary'}`}>
                      Start checklist
                    </Link>
                  )
                }
              />
              <Step
                n={3}
                done={todaysReports.length > 0}
                title="Job report"
                detail={
                  todaysReports.length > 0
                    ? `Sent for ${todaysReports.map((r) => r.customerName).join(', ')}`
                    : checklist
                      ? 'Fill this in when the work is finished'
                      : 'Opens after your checklist is in'
                }
                action={
                  checklist && (
                    <Link to={`${base}/job-report`} className={`btn ${todaysReports.length ? 'btn-secondary' : 'btn-primary'}`}>
                      {todaysReports.length ? 'Add another' : 'Write report'}
                    </Link>
                  )
                }
              />
            </ol>
            <p className="border-t border-line px-6 py-4 text-ink-2">
              Something went wrong on site?{' '}
              <Link to={`${base}/incident-report`} className="font-medium text-ink underline underline-offset-2">
                Report an incident
              </Link>
            </p>
          </section>

          <Panel
            title="Hours on site"
            note="From your job reports, last 14 days"
            aside={
              <p className="text-right">
                <span className="text-2xl font-medium text-ink">{weekHours}</span>
                <span className="ml-2 text-[13px] text-ink-3">in the last 7 days</span>
              </p>
            }
          >
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={hours} margin={{ top: 8, right: 12, bottom: 0, left: -28 }}>
                <CartesianGrid stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: 'var(--line-strong)' }} tickLine={false} minTickGap={16} dy={8} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipItemStyle} cursor={{ fill: 'var(--raised)' }} formatter={(v) => `${v} h`} />
                <Bar name="On site" dataKey="hours" fill="var(--chart-1)" maxBarSize={24} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </Panel>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="text-base font-medium text-ink">Your open tasks</h2>
              <Link to={`${base}/quick-task`} className="text-[13px] text-ink-2 hover:text-ink">
                All tasks
              </Link>
            </div>
            {openTasks.length === 0 ? (
              <EmptyState title="No open tasks" hint="New tasks from HR will show up here" />
            ) : (
              <ul className="divide-y divide-line">
                {openTasks.slice(0, 5).map((t) => {
                  const late = isLate(t);
                  return (
                    <li key={t._id} className="flex min-h-12 items-center justify-between gap-4 px-6 py-3">
                      <span className="text-ink">{t.title}</span>
                      <span className={`shrink-0 text-[13px] ${late ? 'text-bad' : 'text-ink-2'}`}>
                        {late ? 'Overdue since' : 'Due'} {shortDate(t.dueDate)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card overflow-hidden">
            <h2 className="border-b border-line px-6 py-4 text-base font-medium text-ink">From HR</h2>
            {(news.data ?? []).length === 0 ? (
              <EmptyState title="No announcements" />
            ) : (
              <ul className="divide-y divide-line">
                {news.data!.slice(0, 3).map((a) => (
                  <li key={a._id} className="px-6 py-4">
                    <p className="text-ink">{a.title}</p>
                    <p className="mt-0.5 text-[13px] text-ink-2">{a.description}</p>
                    <p className="mt-1 text-xs text-ink-3">{shortDate(a.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <Panel title="Your last 12 weeks" note="One square is one day">
            <div className="grid grid-flow-col grid-cols-12 grid-rows-7 gap-0.5">
              {calendar.map((d) => (
                <span key={d.key} title={`${d.label}: ${dayLevelText[d.level]}`} className={`aspect-square ${dayLevelColor[d.level]}`} />
              ))}
            </div>
            <div className="mt-4">
              <Legend items={dayLevelLegend} />
            </div>
          </Panel>

          <Panel title="Your tasks" note="One square is one task">
            {tasks.data?.length ? <Waffle items={taskSplit(tasks.data)} /> : <EmptyState title="No tasks yet" />}
          </Panel>

          <section className="card overflow-hidden">
            <h2 className="border-b border-line px-6 py-4 text-base font-medium text-ink">Next meetings</h2>
            {upcoming.length === 0 ? (
              <EmptyState title="No meetings planned" />
            ) : (
              <ul className="divide-y divide-line">
                {upcoming.slice(0, 3).map((m) => (
                  <li key={m._id} className="px-6 py-4">
                    <p className="font-mono text-[13px] text-accent-ink">
                      {shortDate(m.date)}, {m.time}
                    </p>
                    <p className="mt-1 text-ink">{m.title}</p>
                    <p className="mt-0.5 text-[13px] text-ink-2">{m.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default EmDashboard;
