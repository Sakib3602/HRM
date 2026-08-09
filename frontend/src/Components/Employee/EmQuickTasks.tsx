import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiClock, FiLoader, FiCheckCircle, FiAlertTriangle, FiSend, FiPlay } from 'react-icons/fi';
import useAxiosEmployee from '../../URI/useAxiosEmployee';
import { useAlert } from '../../Common/Alert/useAlert';
import Alert from '../../Common/Alert/Alert';
import ddImage from '../../assets/dd.png';

interface Task {
  _id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'completed';
  dueDate: string;
  completionNote?: string;
  createdBy: { _id: string; name: string };
  createdAt: string;
}

const statusConfig = {
  pending: { label: 'Pending', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', icon: <FiClock size={12} /> },
  'in-progress': { label: 'In Progress', bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500', icon: <FiLoader size={12} /> },
  completed: { label: 'Completed', bg: 'bg-[#E8F2D9]', text: 'text-[#4F7A3D]', dot: 'bg-[#8FB978]', icon: <FiCheckCircle size={12} /> },
};

const isOverdue = (task: Task) =>
  task.status !== 'completed' && new Date(task.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const EmployeeTasks: React.FC = () => {
  const axiosEmployee = useAxiosEmployee();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [openNoteFor, setOpenNoteFor] = useState<string | null>(null);

  const { data: tasks = [], isLoading } = useQuery<Task[]>({
    queryKey: ['my-tasks'],
    queryFn: async () => {
      const res = await axiosEmployee.get('/tasks/my');
      return res.data;
    },
  });

  const startProgressMutation = useMutation({
    mutationFn: async (id: string) => {
      await axiosEmployee.patch(`/tasks/${id}/status`, { status: 'in-progress' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-tasks'] }),
  });

  const completeMutation = useMutation({
    mutationFn: async ({ id, note }: { id: string; note: string }) => {
      await axiosEmployee.patch(`/tasks/${id}/complete`, { note });
    },
    onSuccess: (_data, variables) => {
      showAlert({ type: 'success', title: 'Task completed', message: 'Your work has been submitted.', duration: 3 });
      setOpenNoteFor(null);
      setNoteDrafts((prev) => {
        const copy = { ...prev };
        delete copy[variables.id];
        return copy;
      });
      queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
    },
    onError: (err: any) => {
      showAlert({
        type: 'error',
        title: 'Could not submit',
        message: err?.response?.data?.message || 'Please write a note before submitting.',
        duration: 4,
      });
    },
  });

  const handleSubmitNote = (taskId: string) => {
    const note = noteDrafts[taskId]?.trim();
    if (!note) {
      showAlert({ type: 'warning', title: 'Note required', message: 'Please describe what you completed.', duration: 3 });
      return;
    }
    completeMutation.mutate({ id: taskId, note });
  };

  const pendingCount = tasks.filter((t) => t.status === 'pending').length;
  const overdueCount = tasks.filter(isOverdue).length;

  return (
    <div className="poppins-regular space-y-5">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E3320]">My Tasks</h1>
          <p className="text-sm text-[#2C3E2F]/70 mt-1">Tasks assigned to you by HR.</p>
        </div>
        {overdueCount > 0 && (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-full">
            <FiAlertTriangle size={12} />
            {overdueCount} overdue
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="py-20 flex flex-col items-center gap-2 text-[#2C3E2F]/60">
          <div className="w-6 h-6 border-2 border-[#DDEAC5] border-t-[#1E3320] rounded-full animate-spin" />
          <p className="text-sm">Loading tasks...</p>
        </div>
      ) : tasks.length === 0 ? (
        // ---------- Empty state — no card, transparent, image বড়, centered ----------
        <div className="flex flex-col items-center justify-center gap-5 py-16">
          <img src={ddImage} alt="No tasks" className="w-72 h-72 object-contain" />
          <div className="text-center">
            <p className="text-[#1E3320] font-bold text-base">No tasks assigned yet</p>
            <p className="text-[#2C3E2F]/70 text-sm mt-1">New tasks from HR will appear here.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-[#DDEAC5] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-left bg-[#F2F8EC] border-b border-[#E4E9E4]">
                    <th className="py-3 px-6 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide">Task</th>
                    <th className="py-3 px-4 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide">Assigned By</th>
                    <th className="py-3 px-4 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide">Assigned Date</th>
                    <th className="py-3 px-4 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide">Due Date</th>
                    <th className="py-3 px-4 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide">Status</th>
                    <th className="py-3 px-6 font-semibold text-[#6B7D6B] text-xs uppercase tracking-wide text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => {
                    const overdue = isOverdue(task);
                    const cfg = statusConfig[task.status];
                    const isNoteOpen = openNoteFor === task._id;

                    return (
                      <React.Fragment key={task._id}>
                        <tr
                          className={`border-b border-[#E4E9E4] last:border-0 transition-colors ${
                            overdue ? 'bg-rose-50/70' : 'hover:bg-[#F2F8EC]/70'
                          }`}
                        >
                          <td className="py-4 px-6 align-top">
                            <div className="flex items-start gap-2.5">
                              {overdue && <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0" />}
                              <div>
                                <p className={`font-semibold ${overdue ? 'text-rose-900' : 'text-[#2C3E2F]'}`}>{task.title}</p>
                                <p className="text-[#6B7D6B] text-xs mt-0.5 max-w-xs line-clamp-1">{task.description}</p>
                                {task.status === 'completed' && task.completionNote && (
                                  <p className="text-[#4F7A3D] text-xs mt-1.5 bg-[#E8F2D9] border border-[#DDEAC5] rounded px-2 py-1 max-w-xs">
                                    <span className="font-semibold">Note: </span>
                                    {task.completionNote}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-4 px-4 align-top text-[#2C3E2F]">{task.createdBy?.name}</td>

                          <td className="py-4 px-4 align-top">
                            <p className={`font-medium ${overdue ? 'text-rose-700' : 'text-[#2C3E2F]'}`}>{formatDate(task.createdAt)}</p>
                          </td>

                          <td className="py-4 px-4 align-top">
                            <p className={`font-medium ${overdue ? 'text-rose-700' : 'text-[#2C3E2F]'}`}>{formatDate(task.dueDate)}</p>
                            {overdue && (
                              <p className="flex items-center gap-1 text-[11px] font-semibold text-rose-600 mt-1">
                                <FiAlertTriangle size={10} /> Overdue
                              </p>
                            )}
                          </td>

                          <td className="py-4 px-4 align-top">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${cfg.bg} ${cfg.text}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                              {cfg.label}
                            </span>
                          </td>

                          <td className="py-4 px-6 align-top text-right">
                            {task.status !== 'completed' ? (
                              <div className="flex items-center justify-end gap-2">
                                {task.status === 'pending' && (
                                  <button
                                    onClick={() => startProgressMutation.mutate(task._id)}
                                    disabled={startProgressMutation.isPending}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 disabled:opacity-60 px-3 py-1.5 rounded-lg transition-colors"
                                  >
                                    <FiPlay size={12} /> Start
                                  </button>
                                )}
                                <button
                                  onClick={() => setOpenNoteFor(isNoteOpen ? null : task._id)}
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#8FB978] hover:bg-[#7CA666] px-3 py-1.5 rounded-lg transition-colors"
                                >
                                  <FiCheckCircle size={12} /> Complete
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-[#9CAA9C]">—</span>
                            )}
                          </td>
                        </tr>

                        {/* Inline note row */}
                        {isNoteOpen && (
                          <tr className="border-b border-[#E4E9E4] bg-[#F2F8EC]">
                            <td colSpan={5} className="px-6 py-4">
                              <label className="block text-xs font-semibold text-[#6B7D6B] mb-1.5">
                                What did you complete? Add a note before submitting.
                              </label>
                              <textarea
                                rows={2}
                                autoFocus
                                placeholder="e.g. Finished the attendance report and shared it in the HR drive..."
                                value={noteDrafts[task._id] ?? ''}
                                onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [task._id]: e.target.value }))}
                                className="w-full px-3.5 py-2.5 bg-white border border-[#E4E9E4] rounded-lg text-sm text-[#2C3E2F] placeholder-[#9CAA9C] focus:outline-none focus:border-[#8FB978] focus:ring-2 focus:ring-[#E8F2D9] transition-all resize-none"
                              />
                              <div className="flex items-center gap-2 mt-2.5">
                                <button
                                  onClick={() => handleSubmitNote(task._id)}
                                  disabled={completeMutation.isPending}
                                  className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#8FB978] hover:bg-[#7CA666] disabled:opacity-60 px-3.5 py-2 rounded-lg transition-colors"
                                >
                                  <FiSend size={13} />
                                  {completeMutation.isPending ? 'Submitting...' : 'Submit & complete'}
                                </button>
                                <button
                                  onClick={() => setOpenNoteFor(null)}
                                  className="text-xs font-semibold text-[#6B7D6B] hover:text-[#2C3E2F] px-3.5 py-2 rounded-lg transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-xs text-[#2C3E2F]/60">
            {pendingCount} pending · {tasks.length} total
          </p>
        </>
      )}
    </div>
  );
};

export default EmployeeTasks;