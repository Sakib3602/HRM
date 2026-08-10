import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { FiUsers, FiTrendingUp, FiInbox } from 'react-icons/fi';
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

const avatarPalette = ['bg-[#8FB978]', 'bg-[#6FA05C]', 'bg-[#5C8A4B]', 'bg-[#A9C98F]', 'bg-[#7CA666]', 'bg-[#4F7A3D]'];
const getAvatarColor = (name: string) => avatarPalette[(name?.charCodeAt(0) ?? 0) % avatarPalette.length];
const getInitials = (name: string) =>
  name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();

const formatChartDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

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
    <div className="mt-5 poppins-regular space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#2C3E2F]">Office Activity</h1>
          <p className="text-sm text-[#6B7D6B] mt-1">Track team activity across all employees.</p>
        </div>

        {/* Range toggle */}
        <div className="flex bg-white border border-[#E4E9E4] rounded-lg p-1">
          {(['today', 'week', 'month'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                range === r ? 'bg-[#8FB978] text-white' : 'text-[#6B7D6B] hover:bg-[#F2F8EC]'
              }`}
            >
              {r === 'today' ? 'Today' : r === 'week' ? '7 Days' : '30 Days'}
            </button>
          ))}
        </div>
      </div>

      {/* Company total */}
      <div className="bg-white rounded-2xl border border-[#E4E9E4] p-5 shadow-sm">
        <div className="flex items-center gap-2 text-[#4F7A3D] mb-1">
          <FiTrendingUp size={16} />
          <span className="text-xs font-semibold uppercase tracking-wide">Company total — {rangeLabel}</span>
        </div>
        <p className="text-3xl font-bold text-[#2C3E2F]">{data?.companyTotal ?? 0}</p>
        <p className="text-xs text-[#9CAA9C] mt-0.5">{employees.length} employees logged activity</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-5">
        {/* ---------- Left: Employee list, sorted by total ---------- */}
        <div className="bg-white rounded-2xl border border-[#E4E9E4] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E9E4] flex items-center gap-2">
            <FiUsers size={16} className="text-[#4F7A3D]" />
            <h2 className="text-sm font-bold text-[#2C3E2F]">Employees, sorted by activity</h2>
          </div>

          {isLoading ? (
            <div className="py-14 flex flex-col items-center gap-2 text-[#9CAA9C]">
              <div className="w-6 h-6 border-2 border-[#DDEAC5] border-t-[#8FB978] rounded-full animate-spin" />
              <p className="text-sm">Loading...</p>
            </div>
          ) : employees.length === 0 ? (
            <div className="py-14 flex flex-col items-center gap-2 text-[#9CAA9C]">
              <FiInbox size={26} />
              <p className="text-sm">No activity logged for this period.</p>
            </div>
          ) : (
            <div className="max-h-130 overflow-y-auto">
              {employees.map((emp, idx) => {
                const isActive = emp.employeeId === activeEmployeeId;
                const barWidth = (emp.total / maxTotal) * 100;

                return (
                  <button
                    key={emp.employeeId}
                    onClick={() => setSelectedEmployeeId(emp.employeeId)}
                    className={`w-full text-left px-5 py-3.5 border-b border-[#E4E9E4] last:border-0 transition-colors ${
                      isActive ? 'bg-[#E8F2D9]' : 'hover:bg-[#F2F8EC]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-[#9CAA9C] w-4 shrink-0">{idx + 1}</span>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-bold shrink-0 ${getAvatarColor(emp.name)}`}>
                        {getInitials(emp.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#2C3E2F] truncate">{emp.name}</p>
                        <p className="text-xs text-[#9CAA9C] truncate">{emp.department}</p>
                      </div>
                      <span className="text-sm font-bold text-[#4F7A3D] shrink-0">{emp.total}</span>
                    </div>
                    <div className="mt-2 h-1.5 bg-[#F2F8EC] rounded-full overflow-hidden ml-7">
                      <div className="h-full bg-[#8FB978] rounded-full transition-all" style={{ width: `${barWidth}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ---------- Right: Selected employee's graph ---------- */}
        <div className="bg-white rounded-2xl border border-[#E4E9E4] shadow-sm p-6">
          {!activeEmployee ? (
            <div className="py-20 flex flex-col items-center gap-2 text-[#9CAA9C]">
              <FiInbox size={26} />
              <p className="text-sm">Select an employee to see their activity graph.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 mb-5">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 ${getAvatarColor(activeEmployee.name)}`}>
                  {getInitials(activeEmployee.name)}
                </div>
                <div>
                  <p className="font-bold text-[#2C3E2F]">{activeEmployee.name}</p>
                  <p className="text-xs text-[#9CAA9C]">{activeEmployee.department} · {rangeLabel}</p>
                </div>
                <span className="ml-auto text-2xl font-bold text-[#4F7A3D]">{activeEmployee.total}</span>
              </div>

              {detailLoading ? (
                <div className="py-16 flex flex-col items-center gap-2 text-[#9CAA9C]">
                  <div className="w-6 h-6 border-2 border-[#DDEAC5] border-t-[#8FB978] rounded-full animate-spin" />
                  <p className="text-sm">Loading graph...</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Trend over time */}
                  <div>
                    <p className="text-xs font-semibold text-[#6B7D6B] uppercase tracking-wide mb-2">Activity trend</p>
                    {detail?.byDate.length === 0 ? (
                      <p className="text-sm text-[#9CAA9C] py-6 text-center">No data for this period.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height={200}>
                        <LineChart data={detail?.byDate}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E4E9E4" />
                          <XAxis dataKey="date" tickFormatter={formatChartDate} tick={{ fontSize: 11, fill: '#6B7D6B' }} />
                          <YAxis tick={{ fontSize: 11, fill: '#6B7D6B' }} allowDecimals={false} />
                          <Tooltip
                            labelFormatter={(v) => formatChartDate(v as string)}
                            contentStyle={{ borderRadius: 8, border: '1px solid #DDEAC5', fontSize: 13 }}
                          />
                          <Line type="monotone" dataKey="total" stroke="#8FB978" strokeWidth={2.5} dot={{ r: 3, fill: '#4F7A3D' }} />
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {/* Breakdown by activity type */}
                  <div>
                    <p className="text-xs font-semibold text-[#6B7D6B] uppercase tracking-wide mb-2">By activity type</p>
                    {detail?.byType.length === 0 ? (
                      <p className="text-sm text-[#9CAA9C] py-6 text-center">No data for this period.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={detail?.byType}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E4E9E4" />
                          <XAxis dataKey="activityType" tick={{ fontSize: 11, fill: '#6B7D6B' }} />
                          <YAxis tick={{ fontSize: 11, fill: '#6B7D6B' }} allowDecimals={false} />
                          <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #DDEAC5', fontSize: 13 }} cursor={{ fill: '#F2F8EC' }} />
                          <Bar dataKey="total" fill="#8FB978" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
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