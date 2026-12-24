import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  Treemap,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { FiInbox } from 'react-icons/fi';
import { Avatar, EmptyState, Loading } from '../../Common/ui';
import {
  axisTick,
  gridStroke,
  lastDays,
  tooltipItemStyle,
  tooltipStyle,
} from '../../Common/chart';
import useAxiosHr from '../../URI/useAxiosHr';

type RangeFilter = 'today' | 'week' | 'month';

interface EmployeeSummary {
  employeeId: string;
  name: string;
  email: string;
  department: string;
  total: number;
}

interface EmployeeSummaryResponse {
  employees: EmployeeSummary[];
  companyTotal: number;
  range: string;
}

interface EmployeeDetail {
  byType: { activityType: string; total: number }[];
  byDate: { date: string; total: number }[];
}

const formatChartDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// The API leaves out days without activity, so add them back as zero
const fillDays = (byDate: EmployeeDetail['byDate'], range: RangeFilter) => {
  if (range === 'today') return byDate;
  const totals = new Map(byDate.map((d) => [d.date, d.total]));
  return lastDays(range === 'week' ? 8 : 31).map((d) => {
    const date = d.toISOString().slice(0, 10);
    return { date, total: totals.get(date) ?? 0 };
  });
};

const TypeTile = ({ x = 0, y = 0, width = 0, height = 0, name = '', value = 0, depth = 1 }: Partial<Record<'x' | 'y' | 'width' | 'height' | 'value' | 'depth', number>> & { name?: string }) => {
  if (depth !== 1) return null;
  const fits = width > name.length * 7.5 + 20 && height > 52;
  return (
    <g>
      <rect x={x + 1} y={y + 1} width={Math.max(width - 2, 0)} height={Math.max(height - 2, 0)} fill="var(--chart-1)" />
      {fits && (
        <text x={x + 12} y={y + 24} fontSize={13} fill="var(--on-accent)">
          {name}
          <tspan x={x + 12} dy={20} fontSize={16} fontWeight={500}>
            {value}
          </tspan>
        </text>
      )}
    </g>
  );
};

const HrOfficeActivity: React.FC = () => {
  const axiosHr = useAxiosHr();
  const [range, setRange] = useState<RangeFilter>('week');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);

  const { data, isLoading } = useQuery<EmployeeSummaryResponse>({
    queryKey: ['hr-office-activity', range],
    queryFn: async () => {
      const res = await axiosHr.get('/office-activity/hr/employees', { params: { range } });
      return res.data;
    },
  });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const employees = data?.employees ?? [];

  // প্রথম employee কে default select করা
  const activeEmployeeId = selectedEmployeeId ?? employees[0]?.employeeId ?? null;
  const activeEmployee = employees.find((e) => e.employeeId === activeEmployeeId);

  const { data: detail, isLoading: detailLoading } = useQuery<EmployeeDetail>({
    queryKey: ['hr-employee-activity-detail', activeEmployeeId, range],
    queryFn: async () => {
      const res = await axiosHr.get(`/office-activity/hr/employee/${activeEmployeeId}`, { params: { range } });
      return res.data;
    },
    enabled: !!activeEmployeeId,
  });

  const maxTotal = useMemo(() => Math.max(...employees.map((e) => e.total), 1), [employees]);

  const rangeLabel = { today: 'Today', week: 'Last 7 days', month: 'Last 30 days' }[range];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Office activity</h1>
          <p className="mt-1 text-ink-2">Track team activity across all employees</p>
        </div>

        {/* Range toggle */}
        <div className="flex bg-card border border-line p-1">
          {(['today', 'week', 'month'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`h-8 px-3 text-[13px] transition-colors ${range === r ? 'bg-raised font-medium text-ink' : 'text-ink-2 hover:text-ink'}`}
            >
              {r === 'today' ? 'Today' : r === 'week' ? '7 days' : '30 days'}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-ink-2">Company total, {rangeLabel.toLowerCase()}</p>
        <p className="mt-1 text-3xl font-medium text-ink">{data?.companyTotal ?? 0}</p>
        <p className="mt-1 text-[13px] text-ink-3">
          {employees.length} {employees.length === 1 ? 'employee' : 'employees'} logged activity
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] items-start gap-5">
        {/* ---------- Left: Employee list, sorted by total ---------- */}
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center gap-2">
            <h2 className="text-base font-medium text-ink">Most active first</h2>
          </div>

          {isLoading ? (
            <Loading label="Loading" />
          ) : employees.length === 0 ? (
            <EmptyState icon={<FiInbox size={24} />} title="No activity logged for this period" />
          ) : (
            <div className="max-h-130 overflow-y-auto">
              {employees.map((emp, idx) => {
                const isActive = emp.employeeId === activeEmployeeId;
                const barWidth = (emp.total / maxTotal) * 100;

                return (
                  <button
                    key={emp.employeeId}
                    onClick={() => setSelectedEmployeeId(emp.employeeId)}
                    className={`w-full text-left px-5 py-3.5 border-b border-line last:border-0 transition-colors ${
                      isActive ? 'bg-raised' : 'hover:bg-raised'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-4 shrink-0 font-mono text-xs text-ink-3">{idx + 1}</span>
                      <Avatar name={emp.name} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-ink truncate">{emp.name}</p>
                        <p className="text-xs text-ink-3 truncate">{emp.department}</p>
                      </div>
                      <span className="shrink-0 font-mono text-ink tabular-nums">{emp.total}</span>
                    </div>
                    <div className="mt-2 ml-7 h-1 overflow-hidden bg-line">
                      <div className={`h-full ${isActive ? 'bg-chart-1' : 'bg-chart-2'}`} style={{ width: `${barWidth}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ---------- Right: Selected employee's graph ---------- */}
        <div className="card p-6">
          {!activeEmployee ? (
            <EmptyState icon={<FiInbox size={24} />} title="Select an employee to see their activity graph" />
          ) : (
            <>
              <div className="flex items-center gap-3 mb-5">
                <Avatar name={activeEmployee.name} />
                <div>
                  <p className="font-medium text-ink">{activeEmployee.name}</p>
                  <p className="text-xs text-ink-3">{activeEmployee.department} · {rangeLabel}</p>
                </div>
                <span className="ml-auto text-2xl font-medium text-ink">{activeEmployee.total}</span>
              </div>

              {detailLoading ? (
                <Loading label="Loading graph" />
              ) : (
                <div className="space-y-6">
                  {/* Trend over time */}
                  <div>
                    <p className="text-xs font-medium text-ink-2 mb-2">Activity trend</p>
                    {detail?.byDate.length === 0 ? (
                      <p className="text-sm text-ink-3 py-6 text-center">No data for this period.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={fillDays(detail?.byDate ?? [], range)} margin={{ top: 8, right: 24, bottom: 0, left: -24 }}>
                          <CartesianGrid stroke={gridStroke} vertical={false} />
                          <XAxis dataKey="date" tickFormatter={formatChartDate} tick={axisTick} axisLine={false} tickLine={false} />
                          <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                          <Tooltip
                            labelFormatter={(v) => formatChartDate(v as string)}
                            contentStyle={tooltipStyle}
                            itemStyle={tooltipItemStyle}
                            cursor={{ fill: 'var(--raised)' }}
                          />
                          <Bar name="Logged" dataKey="total" fill="var(--chart-1)" maxBarSize={24} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {/* Breakdown by activity type */}
                  <div>
                    <p className="text-xs font-medium text-ink-2 mb-2">By activity type</p>
                    {detail?.byType.length === 0 ? (
                      <p className="text-sm text-ink-3 py-6 text-center">No data for this period.</p>
                    ) : (
                      <>
                      <ResponsiveContainer width="100%" height={260}>
                        <Treemap
                          data={detail?.byType.map((t) => ({ name: t.activityType, value: t.total }))}
                          dataKey="value"
                          nameKey="name"
                          content={<TypeTile />}
                          isAnimationActive={false}
                        >
                          <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipItemStyle} />
                        </Treemap>
                      </ResponsiveContainer>
                      <p className="mt-3 text-[13px] text-ink-2">
                        {detail?.byType.map((t) => `${t.activityType} ${t.total}`).join(' · ')}
                      </p>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default HrOfficeActivity;