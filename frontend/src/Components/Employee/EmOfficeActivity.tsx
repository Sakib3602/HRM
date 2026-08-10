import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  FiPlus,
  FiTrash2,
  FiDownload,
  FiTrendingUp,
  FiCalendar,
  FiAward,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';
import useAxiosEmployee from '../../URI/useAxiosEmployee';
import { useAlert } from '../../Common/Alert/useAlert';
import Alert from '../../Common/Alert/Alert';
import ddImage from '../../assets/dd.png';

const ACTIVITY_TYPES = ['Meetings', 'Calls', 'Emails Sent', 'Site Visits', 'Deliveries', 'Follow-ups'] as const;

interface ActivityFormValues {
  date: string;
  activityType: string;
  count: number;
  note: string;
}

interface Activity {
  _id: string;
  date: string;
  activityType: string;
  count: number;
  note?: string;
}

interface ActivityResponse {
  activities: Activity[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

interface Summary {
  todayTotal: number;
  weekTotal: number;
  byType: { activityType: string; total: number }[];
  topActivity: string | null;
}

const LIMIT = 10;

const todayISO = () => new Date().toISOString().split('T')[0];

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const EmOfficeActivity: React.FC = () => {
  const axiosEmployee = useAxiosEmployee();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();

  const [page, setPage] = useState(1);
  const [rangeFilter, setRangeFilter] = useState<'all' | 'week' | 'month'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ActivityFormValues>({
    defaultValues: { date: todayISO(), activityType: ACTIVITY_TYPES[0], count: undefined, note: '' },
  });

  // ---------- সব ডেটা fetch, filter/pagination সহ — DB লেভেলে হচ্ছে ----------
  const { data, isLoading, isFetching } = useQuery<ActivityResponse>({
    queryKey: ['my-activities', page, rangeFilter, typeFilter],
    queryFn: async () => {
      const res = await axiosEmployee.get('/office-activity/my', {
        params: { page, limit: LIMIT, range: rangeFilter, activityType: typeFilter },
      });
      return res.data;
    },
  });

  const activities = data?.activities ?? [];
  const pagination = data?.pagination ?? { total: 0, page: 1, limit: LIMIT, totalPages: 1 };

  const { data: summary } = useQuery<Summary>({
    queryKey: ['my-activity-summary'],
    queryFn: async () => {
      const res = await axiosEmployee.get('/office-activity/my/summary');
      return res.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (formData: ActivityFormValues) => {
      const res = await axiosEmployee.post('/office-activity', formData);
      return res.data;
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Activity logged', message: 'Your activity has been recorded.', duration: 3 });
      reset({ date: todayISO(), activityType: ACTIVITY_TYPES[0], count: undefined, note: '' });
      setPage(1);
      queryClient.invalidateQueries({ queryKey: ['my-activities'] });
      queryClient.invalidateQueries({ queryKey: ['my-activity-summary'] });
    },
    onError: (err: any) => {
      showAlert({
        type: 'error',
        title: 'Failed to log',
        message: err?.response?.data?.message || 'Something went wrong.',
        duration: 4,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      setDeletingId(id);
      await axiosEmployee.delete(`/office-activity/${id}`);
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Removed', message: 'Activity entry deleted.', duration: 2 });
      queryClient.invalidateQueries({ queryKey: ['my-activities'] });
      queryClient.invalidateQueries({ queryKey: ['my-activity-summary'] });
    },
    onSettled: () => setDeletingId(null),
  });

  const onSubmit = (formData: ActivityFormValues) => {
    createMutation.mutate(formData);
  };

  // ---------- CSV Export — client-side, বর্তমান page এর ডেটা দিয়ে ----------
  const handleExportCSV = () => {
    if (activities.length === 0) {
      showAlert({ type: 'warning', title: 'Nothing to export', message: 'There is no logged activity yet.', duration: 3 });
      return;
    }

    const headers = ['Date', 'Activity', 'Count', 'Note'];
    const rows = activities.map((a) => [formatDate(a.date), a.activityType, a.count.toString(), a.note || '']);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `office-activity-${todayISO()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const chartData = summary?.byType ?? [];

  return (
    <div className="poppins-regular space-y-6">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      <div>
        <h1 className="text-2xl font-bold text-[#18554E]">Office Activity</h1>
        <p className="text-sm text-slate-500 mt-1">Log and track your daily office activities.</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
          <div className="flex items-center gap-2 text-[#64D2B5] mb-2">
            <FiCalendar size={18} />
            <span className="text-xs font-bold uppercase tracking-wide text-[#18554E]">Today</span>
          </div>
          <p className="text-3xl font-bold text-[#18554E]">{summary?.todayTotal ?? 0}</p>
          <p className="text-xs font-medium text-slate-400 mt-1">activities logged</p>
        </div>
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
          <div className="flex items-center gap-2 text-[#64D2B5] mb-2">
            <FiTrendingUp size={18} />
            <span className="text-xs font-bold uppercase tracking-wide text-[#18554E]">Last 7 days</span>
          </div>
          <p className="text-3xl font-bold text-[#18554E]">{summary?.weekTotal ?? 0}</p>
          <p className="text-xs font-medium text-slate-400 mt-1">activities logged</p>
        </div>
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
          <div className="flex items-center gap-2 text-[#64D2B5] mb-2">
            <FiAward size={18} />
            <span className="text-xs font-bold uppercase tracking-wide text-[#18554E]">Top activity</span>
          </div>
          <p className="text-3xl font-bold text-[#18554E] truncate">{summary?.topActivity ?? '—'}</p>
          <p className="text-xs font-medium text-slate-400 mt-1">most frequent overall</p>
        </div>
      </div>

      {/* Log form */}
      <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-[#18554E] mb-5">Log today's activity</h2>
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end" noValidate>
          <div>
            <label className="block text-sm font-bold text-[#18554E] mb-2">Date</label>
            <input
              type="date"
              max={todayISO()}
              className="w-full px-4 py-3 bg-[#F4F7F6] border-none rounded-xl text-sm text-[#18554E] focus:outline-none focus:ring-2 focus:ring-[#64D2B5] focus:bg-white transition-all shadow-inner"
              {...register('date', { required: 'Date is required' })}
            />
            {errors.date && <p className="text-rose-500 text-xs mt-1.5 font-medium">{errors.date.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-bold text-[#18554E] mb-2">Activity</label>
            <select
              className="w-full px-4 py-3 bg-[#F4F7F6] border-none rounded-xl text-sm text-[#18554E] focus:outline-none focus:ring-2 focus:ring-[#64D2B5] focus:bg-white transition-all shadow-inner"
              {...register('activityType', { required: true })}
            >
              {ACTIVITY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#18554E] mb-2">Count</label>
            <input
              type="number"
              min={1}
              placeholder="Count"
              className="w-full px-4 py-3 bg-[#F4F7F6] border-none rounded-xl text-sm text-[#18554E] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#64D2B5] focus:bg-white transition-all shadow-inner"
              {...register('count', { required: 'Required', min: { value: 1, message: 'Must be at least 1' } })}
            />
            {errors.count && <p className="text-rose-500 text-xs mt-1.5 font-medium">{errors.count.message}</p>}
          </div>

          <div>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="w-full flex items-center justify-center gap-2 bg-[#64D2B5] hover:bg-[#52C0A4] disabled:opacity-60 text-[#113C37] text-sm font-bold px-6 py-3 rounded-xl shadow-md hover:shadow-lg transition-all"
            >
              <FiPlus size={16} />
              {createMutation.isPending ? 'Adding...' : 'Add Activity'}
            </button>
          </div>

          <div className="sm:col-span-4 mt-2">
            <label className="block text-sm font-bold text-[#18554E] mb-2">Note (optional)</label>
            <input
              type="text"
              placeholder="e.g. Client meeting for Q3 review"
              className="w-full px-4 py-3 bg-[#F4F7F6] border-none rounded-xl text-sm text-[#18554E] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#64D2B5] focus:bg-white transition-all shadow-inner"
              {...register('note')}
            />
          </div>
        </form>
      </div>

      {/* Table with filters */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-6 py-5 border-b border-slate-100">
          <h2 className="text-lg font-bold text-[#18554E]">Your logged activity</h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={rangeFilter}
              onChange={(e) => {
                setRangeFilter(e.target.value as any);
                setPage(1);
              }}
              className="px-3.5 py-2 bg-[#F4F7F6] border border-transparent rounded-lg text-xs font-bold text-[#18554E] focus:outline-none focus:ring-2 focus:ring-[#64D2B5] transition-all"
            >
              <option value="all">All time</option>
              <option value="week">Last 7 days</option>
              <option value="month">Last 30 days</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="px-3.5 py-2 bg-[#F4F7F6] border border-transparent rounded-lg text-xs font-bold text-[#18554E] focus:outline-none focus:ring-2 focus:ring-[#64D2B5] transition-all"
            >
              <option value="all">All activities</option>
              {ACTIVITY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 text-xs font-bold text-[#18554E] bg-[#E8F3F1] border border-[#D1E8E4] hover:bg-[#D1E8E4] px-4 py-2 rounded-lg transition-all"
            >
              <FiDownload size={13} /> Export CSV
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="py-20 flex flex-col items-center gap-3 text-slate-500">
            <div className="w-8 h-8 border-4 border-[#F4F7F6] border-t-[#64D2B5] rounded-full animate-spin" />
            <p className="text-sm font-medium text-[#18554E]">Loading activity...</p>
          </div>
        ) : activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-5 py-16">
            <img src={ddImage} alt="No activity" className="w-56 h-56 object-contain opacity-90" />
            <div className="text-center">
              <p className="text-[#18554E] font-bold text-base">You haven't logged any activity yet</p>
              <p className="text-slate-500 text-sm mt-1">Use the form above to log your first entry.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-left bg-[#F4F7F6] border-b border-slate-100">
                    <th className="py-4 px-6 font-bold text-[#18554E] text-xs uppercase tracking-wider">Date</th>
                    <th className="py-4 px-4 font-bold text-[#18554E] text-xs uppercase tracking-wider">Activity</th>
                    <th className="py-4 px-4 font-bold text-[#18554E] text-xs uppercase tracking-wider">Count</th>
                    <th className="py-4 px-4 font-bold text-[#18554E] text-xs uppercase tracking-wider">Note</th>
                    <th className="py-4 px-6 font-bold text-[#18554E] text-xs uppercase tracking-wider text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {activities.map((a) => (
                    <tr key={a._id} className="hover:bg-[#F9FBFB] transition-colors">
                      <td className="py-4 px-6 text-[#18554E] font-medium">{formatDate(a.date)}</td>
                      <td className="py-4 px-4">
                        <span className="inline-block px-3 py-1 rounded-md text-xs font-bold bg-[#E8F3F1] text-[#18554E] border border-[#D1E8E4]">
                          {a.activityType}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-[#18554E] font-bold">{a.count}</td>
                      <td className="py-4 px-4 text-slate-500 max-w-xs truncate">{a.note || '—'}</td>
                      <td className="py-4 px-6 text-right">
                        <button
                          onClick={() => deleteMutation.mutate(a._id)}
                          disabled={deletingId === a._id}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-rose-600 border border-transparent hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50 px-3 py-2 rounded-lg transition-all"
                        >
                          <FiTrash2 size={13} />
                          {deletingId === a._id ? 'Removing...' : 'Remove'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-white">
              <p className="text-xs font-medium text-slate-500">
                Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
                {isFetching && <span className="ml-2 text-[#64D2B5] animate-pulse">updating...</span>}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={pagination.page <= 1}
                  className="flex items-center gap-1 text-xs font-bold text-[#18554E] bg-[#F4F7F6] hover:bg-[#E8F3F1] disabled:opacity-40 disabled:cursor-not-allowed px-3.5 py-2 rounded-lg transition-all"
                >
                  <FiChevronLeft size={14} /> Prev
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, pagination.totalPages))}
                  disabled={pagination.page >= pagination.totalPages}
                  className="flex items-center gap-1 text-xs font-bold text-[#18554E] bg-[#F4F7F6] hover:bg-[#E8F3F1] disabled:opacity-40 disabled:cursor-not-allowed px-3.5 py-2 rounded-lg transition-all"
                >
                  Next <FiChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bar chart — totals by type */}
      <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-[#18554E] mb-6">Your activity totals</h2>
        {chartData.length === 0 ? (
          <div className="py-12 text-center text-sm font-medium text-slate-400">No data to chart yet.</div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F4F7F6" vertical={false} />
              <XAxis dataKey="activityType" tick={{ fontSize: 12, fill: '#64748b', fontWeight: 600 }} axisLine={false} tickLine={false} dy={10} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b', fontWeight: 600 }} allowDecimals={false} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', border: '1px solid #D1E8E4', fontSize: '13px', fontWeight: 600, color: '#18554E', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                cursor={{ fill: '#F4F7F6' }}
              />
              <Bar dataKey="total" fill="#64D2B5" radius={[6, 6, 0, 0]} maxBarSize={50} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default EmOfficeActivity;