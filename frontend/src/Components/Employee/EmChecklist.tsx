import React, { useContext, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
            FiSend,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';
import { EmptyState, JobTag, Loading } from '../../Common/ui';
import useAxiosEmployee from '../../URI/useAxiosEmployee';
import { AuthContext } from '../../Common/AUTH/AuthProvider';
import { useAlert } from '../../Common/Alert/useAlert';
import Alert from '../../Common/Alert/Alert';

interface ChecklistFormValues {
  siteAddress: string;
  comments: string;
  ppeChecked: boolean;
  vehicleChecked: boolean;
  toolsChecked: boolean;
  workAreaSafe: boolean;
  firstAidAvailable: boolean;
}

interface ChecklistRecord {
  _id: string;
  jobNumber: string;
  siteAddress: string;
  items: {
    ppeChecked: boolean;
    vehicleChecked: boolean;
    toolsChecked: boolean;
    workAreaSafe: boolean;
    firstAidAvailable: boolean;
  };
  comments?: string;
  submittedAt: string;
}

interface ChecklistResponse {
  checklists: ChecklistRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

const checklistItems: { key: keyof ChecklistFormValues; label: string }[] = [
  { key: 'ppeChecked', label: 'PPE' },
  { key: 'vehicleChecked', label: 'Vehicle' },
  { key: 'toolsChecked', label: 'Tools and equipment' },
  { key: 'workAreaSafe', label: 'Work area safe and clear' },
  { key: 'firstAidAvailable', label: 'First aid kit on hand' },
];

const formatDateTime = (dateStr: string) =>
  new Date(dateStr).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const LIMIT = 10;

const DailyChecklist: React.FC = () => {
  const axiosEmployee = useAxiosEmployee();
  const queryClient = useQueryClient();
  const { user } = useContext(AuthContext)!;
  const { alert, showAlert, hideAlert } = useAlert();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChecklistFormValues>({
    defaultValues: {
      ppeChecked: false,
      vehicleChecked: false,
      toolsChecked: false,
      workAreaSafe: false,
      firstAidAvailable: false,
    },
  });

  const { data, isLoading, isFetching } = useQuery<ChecklistResponse>({
    queryKey: ['my-checklists', page],
    queryFn: async () => {
      const res = await axiosEmployee.get('/checklists/my', {
        params: { page, limit: LIMIT },
      });
      return res.data;
    },
  });

  const history = data?.checklists ?? [];
  const pagination = data?.pagination ?? { total: 0, page: 1, limit: LIMIT, totalPages: 1 };

  const submitMutation = useMutation({
    mutationFn: async (formData: ChecklistFormValues) => {
      const res = await axiosEmployee.post('/checklists', {
        siteAddress: formData.siteAddress,
        comments: formData.comments,
        items: {
          ppeChecked: formData.ppeChecked,
          vehicleChecked: formData.vehicleChecked,
          toolsChecked: formData.toolsChecked,
          workAreaSafe: formData.workAreaSafe,
          firstAidAvailable: formData.firstAidAvailable,
        },
      });
      return res.data;
    },
    onSuccess: (responseData) => {
      showAlert({
        type: 'success',
        title: 'Checklist submitted',
        message: `Job number ${responseData.jobNumber} has been recorded.`,
        duration: 4,
      });
      reset();
      setPage(1);
      queryClient.invalidateQueries({ queryKey: ['my-checklists'] });
    },
    onError: (err: any) => {
      showAlert({
        type: 'error',
        title: 'Submission failed',
        message: err?.response?.data?.message || 'Something went wrong.',
        duration: 4,
      });
    },
  });

  const onSubmit = (formData: ChecklistFormValues) => {
    submitMutation.mutate(formData);
  };

  const formattedDate = currentTime.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const formattedTime = currentTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="space-y-6">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      <div>
        <h1 className="page-title">Daily checklist</h1>
        <p className="mt-1 text-ink-2">Complete this before starting your job for the day</p>
      </div>

      {/* Form */}
      <div className="card p-6">
        <dl className="mb-6 flex flex-wrap gap-x-12 gap-y-4 border-b border-line pb-6">
          <div>
            <dt className="text-[13px] text-ink-3">Employee</dt>
            <dd className="mt-1 text-ink">{user?.name}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-ink-3">Date and time</dt>
            <dd className="mt-1 text-ink">
              {formattedDate}, {formattedTime}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-ink-3">Job number</dt>
            <dd className="mt-1 text-ink">Given when you submit</dd>
          </div>
        </dl>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {/* Site address */}
          <div className="mb-5">
            <label className="label">
              Site address
            </label>
            <input
              type="text"
              placeholder="e.g. House 22, Road 7, Dhanmondi"
              className="field"
              {...register('siteAddress', { required: 'Site address is required' })}
            />
            {errors.siteAddress && <p className="field-error">{errors.siteAddress.message}</p>}
          </div>

          {/* Checklist items */}
          <div className="mb-5">
            <label className="label">
              Tick what you have checked
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {checklistItems.map((item) => (
                <label
                  key={item.key}
                  className="flex h-11 cursor-pointer items-center gap-3 border border-line-strong px-4 transition-colors hover:bg-raised has-checked:border-accent has-checked:bg-accent-soft"
                >
                  <input
                    type="checkbox"
                    className="size-4 shrink-0"
                    {...register(item.key)}
                  />
                  <span className="text-ink">{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Comments */}
          <div className="mb-6">
            <label className="label">Comments (optional)</label>
            <textarea
              rows={3}
              placeholder="Any additional notes about today's job"
              className="field"
              {...register('comments')}
            />
          </div>

          <button
            type="submit"
            disabled={submitMutation.isPending}
            className="btn btn-primary w-full sm:w-auto"
          >
            <FiSend size={16} />
            {submitMutation.isPending ? 'Submitting' : 'Submit checklist'}
          </button>
        </form>
      </div>

      {/* History */}
      <div>
        <h2 className="text-base font-medium text-ink mb-4">Submission history</h2>

        {isLoading ? (
          <Loading label="Loading history" />
        ) : history.length === 0 ? (
          <EmptyState title="No checklists submitted yet" hint="Your submitted checklists will appear here" />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Job number</th>
                    <th>Site address</th>
                    <th>Status</th>
                    <th className="text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {history.map((record) => {
                    const checkedCount = Object.values(record.items).filter(Boolean).length;
                    return (
                      <tr key={record._id} className="hover:bg-raised transition-colors">
                        <td>
                          <JobTag>{record.jobNumber}</JobTag>
                        </td>
                        <td className="text-ink font-medium">{record.siteAddress}</td>
                        <td>
                          <span
                            className={`badge ${
                              checkedCount === 5 
                                ? 'bg-ok-soft text-ok' 
                                : checkedCount >= 3 
                                  ? 'bg-accent-soft text-accent-ink' 
                                  : 'bg-bad-soft text-bad'
                            }`}
                          >
                            {checkedCount}/5 checked
                          </span>
                        </td>
                        <td className="text-right text-ink-2 text-xs font-medium whitespace-nowrap">
                          {formatDateTime(record.submittedAt)}
                        </td>
                      </tr>
                    );
                  })}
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
          </div>
        )}
      </div>
    </div>
  );
};

export default DailyChecklist;