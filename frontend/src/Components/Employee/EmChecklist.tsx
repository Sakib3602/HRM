import React, { useContext, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FiCheckSquare,
  FiMapPin,
  FiClock,
  FiUser,
  FiHash,
  FiSend,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';
import useAxiosEmployee from '../../URI/useAxiosEmployee';
import { AuthContext } from '../../Common/AUTH/AuthProvider';
import { useAlert } from '../../Common/Alert/useAlert';
import Alert from '../../Common/Alert/Alert';
import ddImage from '../../assets/dd.png';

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
  { key: 'ppeChecked', label: 'PPE Checked' },
  { key: 'vehicleChecked', label: 'Vehicle Checked' },
  { key: 'toolsChecked', label: 'Tools & Equipment Checked' },
  { key: 'workAreaSafe', label: 'Work Area Safe & Clear' },
  { key: 'firstAidAvailable', label: 'First Aid Kit Available' },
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
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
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
    <div className="poppins-regular space-y-6">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      <div>
        <h1 className="text-2xl font-bold text-[#18554E]">Daily Checklist</h1>
        <p className="text-sm text-slate-500 mt-1">Complete this before starting your job for the day.</p>
      </div>

      {/* Form */}
      <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
        {/* Auto-filled info strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          <div className="flex items-center gap-3 bg-[#F4F7F6] rounded-2xl px-4 py-3">
            <div className="w-8 h-8 rounded-full bg-[#18554E]/10 flex items-center justify-center shrink-0">
              <FiUser size={15} className="text-[#18554E]" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Employee</p>
              <p className="text-sm font-semibold text-[#18554E] truncate">{user?.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-[#F4F7F6] rounded-2xl px-4 py-3">
            <div className="w-8 h-8 rounded-full bg-[#18554E]/10 flex items-center justify-center shrink-0">
              <FiClock size={15} className="text-[#18554E]" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Date & Time</p>
              <p className="text-sm font-semibold text-[#18554E] truncate">
                {formattedDate}, {formattedTime}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-[#F4F7F6] rounded-2xl px-4 py-3">
            <div className="w-8 h-8 rounded-full bg-[#18554E]/10 flex items-center justify-center shrink-0">
              <FiHash size={15} className="text-[#18554E]" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Job Number</p>
              <p className="text-sm font-semibold text-[#18554E]">Auto-generated</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {/* Site address */}
          <div className="mb-5">
            <label className="block text-sm font-semibold text-[#18554E] mb-2 flex items-center gap-1.5">
              <FiMapPin size={15} className="text-[#64D2B5]" /> Site address
            </label>
            <input
              type="text"
              placeholder="e.g. 42 Baker Street, London"
              className="w-full px-4 py-3 bg-[#F4F7F6] border-none rounded-xl text-sm text-[#18554E] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#64D2B5] focus:bg-white transition-all shadow-inner"
              {...register('siteAddress', { required: 'Site address is required' })}
            />
            {errors.siteAddress && <p className="text-rose-500 text-xs mt-1.5 font-medium">{errors.siteAddress.message}</p>}
          </div>

          {/* Checklist items */}
          <div className="mb-5">
            <label className="block text-sm font-semibold text-[#18554E] mb-3 flex items-center gap-1.5">
              <FiCheckSquare size={15} className="text-[#64D2B5]" /> Checklist items
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {checklistItems.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-3 bg-white border border-[#E8F3F1] hover:border-[#64D2B5] rounded-xl px-4 py-3.5 cursor-pointer shadow-sm hover:shadow transition-all"
                >
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-slate-300 text-[#18554E] focus:ring-[#64D2B5] transition-all"
                    {...register(item.key)}
                  />
                  <span className="text-sm font-medium text-[#18554E]">{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Comments */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-[#18554E] mb-2">Comments (Optional)</label>
            <textarea
              rows={3}
              placeholder="Any additional notes about today's job..."
              className="w-full px-4 py-3 bg-[#F4F7F6] border-none rounded-xl text-sm text-[#18554E] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#64D2B5] focus:bg-white transition-all resize-none shadow-inner"
              {...register('comments')}
            />
          </div>

          <button
            type="submit"
            disabled={submitMutation.isPending}
            className="flex items-center justify-center gap-2 bg-[#64D2B5] hover:bg-[#52C0A4] disabled:opacity-60 disabled:cursor-not-allowed text-[#113C37] text-sm font-bold px-6 py-3 rounded-full shadow-md hover:shadow-lg transition-all w-full sm:w-auto"
          >
            <FiSend size={16} />
            {submitMutation.isPending ? 'Submitting...' : 'Submit Checklist'}
          </button>
        </form>
      </div>

      {/* History */}
      <div>
        <h2 className="text-lg font-bold text-[#18554E] mb-4">Submission History</h2>

        {isLoading ? (
          <div className="bg-white rounded-3xl border border-slate-100 py-14 flex flex-col items-center gap-3 text-slate-500 shadow-sm">
            <div className="w-8 h-8 border-4 border-[#F4F7F6] border-t-[#64D2B5] rounded-full animate-spin" />
            <p className="text-sm font-medium text-[#18554E]">Loading history...</p>
          </div>
        ) : history.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-12 bg-white rounded-3xl border border-slate-100 shadow-sm">
            <img src={ddImage} alt="No checklists" className="w-48 h-48 object-contain opacity-80" />
            <div className="text-center">
              <p className="text-[#18554E] font-bold text-base">No checklists submitted yet</p>
              <p className="text-slate-500 text-sm mt-1">Your submitted checklists will appear here.</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-left bg-[#F4F7F6] border-b border-slate-100">
                    <th className="py-4 px-6 font-bold text-[#18554E] text-xs uppercase tracking-wider">Job Number</th>
                    <th className="py-4 px-4 font-bold text-[#18554E] text-xs uppercase tracking-wider">Site Address</th>
                    <th className="py-4 px-4 font-bold text-[#18554E] text-xs uppercase tracking-wider">Status</th>
                    <th className="py-4 px-6 font-bold text-[#18554E] text-xs uppercase tracking-wider text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {history.map((record) => {
                    const checkedCount = Object.values(record.items).filter(Boolean).length;
                    return (
                      <tr key={record._id} className="hover:bg-[#F9FBFB] transition-colors">
                        <td className="py-4 px-6">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#18554E] bg-[#E8F3F1] border border-[#D1E8E4] px-3 py-1.5 rounded-lg">
                            <FiHash size={11} className="text-[#64D2B5]" /> {record.jobNumber}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-[#18554E] font-medium">{record.siteAddress}</td>
                        <td className="py-4 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold ${
                              checkedCount === 5 
                                ? 'bg-emerald-50 text-emerald-700' 
                                : checkedCount >= 3 
                                  ? 'bg-amber-50 text-amber-700' 
                                  : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {checkedCount}/5 Checked
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right text-slate-500 text-xs font-medium whitespace-nowrap">
                          {formatDateTime(record.submittedAt)}
                        </td>
                      </tr>
                    );
                  })}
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
          </div>
        )}
      </div>
    </div>
  );
};

export default DailyChecklist;