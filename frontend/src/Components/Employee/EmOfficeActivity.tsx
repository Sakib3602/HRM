import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  Cell,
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
        FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';
import { EmptyState, Loading } from '../../Common/ui';
import { axisTick, gridStroke, tooltipItemStyle, tooltipStyle } from '../../Common/chart';
import useAxiosEmployee from '../../URI/useAxiosEmployee';
import { useAlert } from '../../Common/Alert/useAlert';
import Alert from '../../Common/Alert/Alert';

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
    <div className="space-y-6">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      <div>
        <h1 className="page-title">Office activity</h1>
        <p className="mt-1 text-ink-2">Log and track your daily office activities</p>
      </div>

      <dl className="grid gap-4 sm:grid-cols-[1fr_1fr_2fr]">
        <div className="card p-5">
          <dt className="text-ink-2">Today</dt>
          <dd className="mt-2 text-3xl font-medium text-ink">{summary?.todayTotal ?? 0}</dd>
        </div>
        <div className="card p-5">
          <dt className="text-ink-2">Last 7 days</dt>
          <dd className="mt-2 text-3xl font-medium text-ink">{summary?.weekTotal ?? 0}</dd>
        </div>
        <div className="card p-5">
          <dt className="text-ink-2">Logged most often</dt>
          <dd className="mt-2 truncate text-3xl text-ink">{summary?.topActivity ?? 'Nothing yet'}</dd>
        </div>
      </dl>

      {/* Log form */}
      <div className="card p-6">
        <h2 className="text-base font-medium text-ink mb-5">Log today's activity</h2>
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end" noValidate>
          <div>
            <label className="label">Date</label>
            <input
              type="date"
              max={todayISO()}
              className="field"
              {...register('date', { required: 'Date is required' })}
            />
            {errors.date && <p className="field-error">{errors.date.message}</p>}
          </div>

          <div>
            <label className="label">Activity</label>
            <select
              className="field"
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
            <label className="label">Count</label>
            <input
              type="number"
              min={1}
              placeholder="Count"
              className="field"
              {...register('count', { required: 'Required', min: { value: 1, message: 'Must be at least 1' } })}
            />
            {errors.count && <p className="field-error">{errors.count.message}</p>}
          </div>

          <div>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="btn btn-primary w-full"
            >
              <FiPlus size={16} />
              {createMutation.isPending ? 'Adding' : 'Add activity'}
            </button>
          </div>

          <div className="sm:col-span-4">
            <label className="label">Note (optional)</label>
            <input
              type="text"
              placeholder="e.g. Site visit with Square Hospital"
              className="field"
              {...register('note')}
            />
          </div>
        </form>
      </div>

      {/* Table with filters */}
      <div className="card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-6 py-4 border-b border-line">
          <h2 className="text-base font-medium text-ink">Your logged activity</h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={rangeFilter}
              onChange={(e) => {
                setRangeFilter(e.target.value as any);
                setPage(1);
              }}
              className="field sm:w-40"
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
              className="field sm:w-40"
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
              className="btn btn-secondary"
            >
              <FiDownload size={13} /> Export CSV
            </button>
          </div>
        </div>

        {isLoading ? (
          <Loading label="Loading activity" />
        ) : activities.length === 0 ? (
          <EmptyState title="You haven't logged any activity yet" hint="Use the form above to log your first entry" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Activity</th>
                    <th>Count</th>
                    <th>Note</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {activities.map((a) => (
                    <tr key={a._id} className="hover:bg-raised transition-colors">
                      <td className="text-ink font-medium">{formatDate(a.date)}</td>
                      <td>
                        <span className="badge">
                          {a.activityType}
                        </span>
                      </td>
                      <td className="text-ink font-medium">{a.count}</td>
                      <td className="text-ink-2 max-w-xs truncate">{a.note || '—'}</td>
                      <td className="text-right">
                        <button
                          onClick={() => deleteMutation.mutate(a._id)}
                          disabled={deletingId === a._id}
                          className="btn btn-sm btn-danger"
                        >
                          <FiTrash2 size={13} />
                          {deletingId === a._id ? 'Removing' : 'Remove'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-line bg-card">
              <p className="text-xs font-medium text-ink-2">
                Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
                {isFetching && <span className="ml-2 text-ink-3">Updating</span>}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={pagination.page <= 1}
                  className="btn btn-sm btn-secondary"
                >
                  <FiChevronLeft size={14} /> Prev
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, pagination.totalPages))}
                  disabled={pagination.page >= pagination.totalPages}
                  className="flex items-center gap-1 text-xs font-medium text-ink bg-raised hover:bg-raised disabled:opacity-40 disabled:cursor-not-allowed px-3.5 py-2 transition-colors"
                >
                  Next <FiChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bar chart — totals by type */}
      <div className="card p-6">
        <h2 className="text-base font-medium text-ink mb-6">Your activity totals</h2>
        {chartData.length === 0 ? (
          <EmptyState title="Nothing to chart yet" />
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis dataKey="activityType" tick={axisTick} axisLine={false} tickLine={false} dy={10} />
              <YAxis tick={axisTick} allowDecimals={false} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                itemStyle={tooltipItemStyle}
                cursor={{ fill: 'var(--raised)' }}
              />
              <Bar dataKey="total" fill="var(--ink-3)" maxBarSize={24}>
                {chartData.map((d, i) => (
                  <Cell key={d.activityType} fill={i === 0 ? 'var(--chart-1)' : 'var(--chart-2)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default EmOfficeActivity;