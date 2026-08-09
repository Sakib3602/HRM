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
    <div className="poppins-regular space-y-5">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      <div>
        <h1 className="text-xl font-bold text-[#1E3320]">Daily Checklist</h1>
        <p className="text-sm text-[#2C3E2F]/70 mt-1">Complete this before starting your job for the day.</p>
      </div>

      {/* Form */}
      <div className="bg-white rounded-2xl border border-[#DDEAC5] p-6 shadow-sm">
        {/* Auto-filled info strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          <div className="flex items-center gap-3 bg-[#F2F8EC] border border-[#E4E9E4] rounded-lg px-4 py-3">
            <FiUser size={16} className="text-[#4F7A3D] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-[#9CAA9C] uppercase">Employee</p>
              <p className="text-sm font-medium text-[#2C3E2F] truncate">{user?.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-[#F2F8EC] border border-[#E4E9E4] rounded-lg px-4 py-3">
            <FiClock size={16} className="text-[#4F7A3D] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-[#9CAA9C] uppercase">Date & Time</p>
              <p className="text-sm font-medium text-[#2C3E2F] truncate">
                {formattedDate}, {formattedTime}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-[#F2F8EC] border border-[#E4E9E4] rounded-lg px-4 py-3">
            <FiHash size={16} className="text-[#4F7A3D] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-[#9CAA9C] uppercase">Job Number</p>
              <p className="text-sm font-medium text-[#2C3E2F]">Auto-generated on submit</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {/* Site address */}
          <div className="mb-5">
            <label className="block text-xs font-semibold text-[#6B7D6B] mb-1.5 flex items-center gap-1.5">
              <FiMapPin size={13} /> Site address
            </label>
            <input
              type="text"
              placeholder="e.g. 42 Baker Street, London"
              className="w-full px-3.5 py-2.5 bg-[#F2F8EC] border border-[#E4E9E4] rounded-lg text-sm text-[#2C3E2F] placeholder-[#9CAA9C] focus:outline-none focus:border-[#8FB978] focus:ring-2 focus:ring-[#E8F2D9] focus:bg-white transition-all"
              {...register('siteAddress', { required: 'Site address is required' })}
            />
            {errors.siteAddress && <p className="text-red-500 text-xs mt-1">{errors.siteAddress.message}</p>}
          </div>

          {/* Checklist items */}
          <div className="mb-5">
            <label className="block text-xs font-semibold text-[#6B7D6B] mb-2.5 flex items-center gap-1.5">
              <FiCheckSquare size={13} /> Checklist items
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {checklistItems.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-3 bg-[#F2F8EC] border border-[#E4E9E4] rounded-lg px-4 py-3 cursor-pointer hover:border-[#8FB978] transition-colors"
                >
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-[#C7D6BF] text-[#8FB978] focus:ring-[#8FB978]"
                    {...register(item.key)}
                  />
                  <span className="text-sm text-[#2C3E2F]">{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Comments */}
          <div className="mb-6">
            <label className="block text-xs font-semibold text-[#6B7D6B] mb-1.5">Comments</label>
            <textarea
              rows={3}
              placeholder="Any additional notes about today's job..."
              className="w-full px-3.5 py-2.5 bg-[#F2F8EC] border border-[#E4E9E4] rounded-lg text-sm text-[#2C3E2F] placeholder-[#9CAA9C] focus:outline-none focus:border-[#8FB978] focus:ring-2 focus:ring-[#E8F2D9] focus:bg-white transition-all resize-none"
              {...register('comments')}
            />
          </div>

          <button
            type="submit"
            disabled={submitMutation.isPending}
            className="flex items-center gap-2 bg-[#8FB978] hover:bg-[#7CA666] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow-sm hover:shadow transition-all"
          >
            <FiSend size={16} />
            {submitMutation.isPending ? 'Submitting...' : 'Submit checklist'}
          </button>
        </form>
      </div>

      {/* History */}
      <div>
        <h2 className="text-base font-bold text-[#1E3320] mb-3">Submission history</h2>

        {isLoading ? (
          <div className="bg-white rounded-2xl border border-[#DDEAC5] py-14 flex flex-col items-center gap-2 text-[#6B7D6B]">
            <div className="w-6 h-6 border-2 border-[#DDEAC5] border-t-[#8FB978] rounded-full animate-spin" />
            <p className="text-sm">Loading history...</p>
          </div>
        ) : history.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-10">
            <img src={ddImage} alt="No checklists" className="w-56 h-56 object-contain" />
            <div className="text-center">
              <p className="text-[#1E3320] font-bold text-sm">No checklists submitted yet</p>
              <p className="text-[#2C3E2F]/70 text-xs mt-1">Your submitted checklists will appear here.</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#DDEAC5] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-left bg-[#F2F8EC] border-b border-[#E4E9E4]">
                    <th className="py-3 px-6 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide">Job Number</th>
                    <th className="py-3 px-4 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide">Site Address</th>
                    <th className="py-3 px-4 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide">Items Checked</th>
                    <th className="py-3 px-6 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((record) => {
                    const checkedCount = Object.values(record.items).filter(Boolean).length;
                    return (
                      <tr key={record._id} className="border-b border-[#E4E9E4] last:border-0 hover:bg-[#F2F8EC]/70 transition-colors">
                        <td className="py-3.5 px-6">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4F7A3D] bg-[#E8F2D9] px-2.5 py-1 rounded-full">
                            <FiHash size={11} /> {record.jobNumber}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-[#2C3E2F]">{record.siteAddress}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`text-xs font-semibold ${
                              checkedCount === 5 ? 'text-[#4F7A3D]' : checkedCount >= 3 ? 'text-amber-600' : 'text-rose-600'
                            }`}
                          >
                            {checkedCount}/5 checked
                          </span>
                        </td>
                        <td className="py-3.5 px-6 text-right text-[#6B7D6B] text-xs">{formatDateTime(record.submittedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-[#E4E9E4]">
              <p className="text-xs text-[#6B7D6B]">
                Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
                {isFetching && <span className="ml-2 text-[#9CAA9C]">updating...</span>}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={pagination.page <= 1}
                  className="flex items-center gap-1 text-xs font-semibold text-[#2C3E2F] border border-[#E4E9E4] hover:bg-[#F2F8EC] disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 rounded-lg transition-colors"
                >
                  <FiChevronLeft size={13} /> Prev
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, pagination.totalPages))}
                  disabled={pagination.page >= pagination.totalPages}
                  className="flex items-center gap-1 text-xs font-semibold text-[#2C3E2F] border border-[#E4E9E4] hover:bg-[#F2F8EC] disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 rounded-lg transition-colors"
                >
                  Next <FiChevronRight size={13} />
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