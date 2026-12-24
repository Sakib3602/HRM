// Shared look for every recharts chart. CSS variables, so charts follow the light and dark theme
export const axisTick = { fontSize: 12, fill: 'var(--ink-3)', fontFamily: 'var(--font-mono)' };
export const tooltipStyle = {
  borderRadius: 0,
  border: '1px solid var(--line-strong)',
  background: 'var(--card)',
  color: 'var(--ink)',
  boxShadow: 'var(--float)',
  fontSize: 13,
};
export const tooltipItemStyle = { color: 'var(--ink-2)' };
export const gridStroke = 'var(--line)';

export interface LegendItem {
  label: string;
  color: string;
  value?: number;
}

export interface TaskLike {
  status: 'pending' | 'in-progress' | 'completed';
  dueDate: string;
}
export const isLate = (t: TaskLike) => t.status !== 'completed' && new Date(t.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);

export const taskSplit = (tasks: TaskLike[]): Required<LegendItem>[] => {
  const late = tasks.filter(isLate).length;
  const count = (s: TaskLike['status']) => tasks.filter((t) => t.status === s && !isLate(t)).length;
  return [
    { label: 'Completed', color: 'var(--chart-1)', value: count('completed') },
    { label: 'In progress', color: 'var(--chart-2)', value: count('in-progress') },
    { label: 'Pending', color: 'var(--line-strong)', value: count('pending') },
    { label: 'Overdue', color: 'var(--bad)', value: late },
  ];
};

/** 0 = nothing, 1 = checklist only, 2 = checklist and job report */
export type DayLevel = 0 | 1 | 2;
export const dayLevelColor = ['bg-chart-0', 'bg-chart-2', 'bg-chart-1'];
export const dayLevelText = ['Nothing sent', 'Checklist only', 'Checklist and job report'];
export const dayLevelLegend: LegendItem[] = [
  { label: 'Nothing sent', color: 'var(--chart-0)' },
  { label: 'Checklist only', color: 'var(--chart-2)' },
  { label: 'Both', color: 'var(--chart-1)' },
];

export const dayKey = (d: Date | string) => new Date(d).toLocaleDateString('en-CA');
export const shortDate = (d: Date | string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const lastDays = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (n - 1 - i));
    return d;
  });

/** Hours between two HH:MM times, past midnight included */
export const hoursBetween = (start?: string, finish?: string) => {
  const mins = (t?: string) => {
    const [h, m] = (t ?? '').split(':').map(Number);
    return h * 60 + m;
  };
  const diff = mins(finish) - mins(start);
  return Number.isFinite(diff) ? (diff < 0 ? diff + 1440 : diff) / 60 : 0;
};
export const roundHours = (h: number) => Math.round(h * 10) / 10;
