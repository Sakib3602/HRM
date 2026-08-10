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
  completed: { label: 'Completed', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', icon: <FiCheckCircle size={12} /> },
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
    <div className="poppins-regular space-y-6">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#18554E]">My Tasks</h1>
          <p className="text-sm text-slate-500 mt-1">Tasks assigned to you by HR.</p>
        </div>
        {overdueCount > 0 && (
          <span className="flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-full shadow-sm">
            <FiAlertTriangle size={13} />
            {overdueCount} overdue
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="py-20 flex flex-col items-center gap-3 text-slate-500 bg-white rounded-3xl border border-slate-100 shadow-sm">
          <div className="w-8 h-8 border-4 border-[#F4F7F6] border-t-[#64D2B5] rounded-full animate-spin" />
          <p className="text-sm font-medium text-[#18554E]">Loading tasks...</p>
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-5 py-16 bg-white rounded-3xl border border-slate-100 shadow-sm">
          <img src={ddImage} alt="No tasks" className="w-72 h-72 object-contain opacity-90" />
          <div className="text-center">
            <p className="text-[#18554E] font-bold text-base">No tasks assigned yet</p>
            <p className="text-slate-500 text-sm mt-1">New tasks from HR will appear here.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-left bg-[#F4F7F6] border-b border-slate-100">
                    <th className="py-4 px-6 font-bold text-[#18554E] text-xs uppercase tracking-wider">Task</th>
                    <th className="py-4 px-4 font-bold text-[#18554E] text-xs uppercase tracking-wider">Assigned By</th>
                    <th className="py-4 px-4 font-bold text-[#18554E] text-xs uppercase tracking-wider">Assigned Date</th>
                    <th className="py-4 px-4 font-bold text-[#18554E] text-xs uppercase tracking-wider">Due Date</th>
                    <th className="py-4 px-4 font-bold text-[#18554E] text-xs uppercase tracking-wider">Status</th>
                    <th className="py-4 px-6 font-bold text-[#18554E] text-xs uppercase tracking-wider text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {tasks.map((task) => {
                    const overdue = isOverdue(task);
                    const cfg = statusConfig[task.status];
                    const isNoteOpen = openNoteFor === task._id;

                    return (
                      <React.Fragment key={task._id}>
                        <tr
                          className={`transition-colors ${
                            overdue ? 'bg-rose-50/50' : 'hover:bg-[#F9FBFB]'
                          }`}
                        >
                          <td className="py-4 px-6 align-top">
                            <div className="flex items-start gap-2.5">
                              {overdue && <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 shadow-sm" />}
                              <div>
                                <p className={`font-bold ${overdue ? 'text-rose-900' : 'text-[#18554E]'}`}>{task.title}</p>
                                <p className="text-slate-500 text-xs mt-1 max-w-xs line-clamp-2">{task.description}</p>
                                {task.status === 'completed' && task.completionNote && (
                                  <p className="text-emerald-700 text-xs mt-2 bg-emerald-50 border border-emerald-100 rounded-lg px-2.5 py-1.5 max-w-xs font-medium">
                                    <span className="font-bold">Note: </span>
                                    {task.completionNote}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-4 px-4 align-top text-[#18554E] font-medium">{task.createdBy?.name}</td>

                          <td className="py-4 px-4 align-top">
                            <p className={`font-medium ${overdue ? 'text-rose-700' : 'text-slate-600'}`}>{formatDate(task.createdAt)}</p>
                          </td>

                          <td className="py-4 px-4 align-top">
                            <p className={`font-bold ${overdue ? 'text-rose-700' : 'text-[#18554E]'}`}>{formatDate(task.dueDate)}</p>
                            {overdue && (
                              <p className="flex items-center gap-1 text-[11px] font-bold text-rose-500 mt-1">
                                <FiAlertTriangle size={11} /> Overdue
                              </p>
                            )}
                          </td>

                          <td className="py-4 px-4 align-top">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold ${cfg.bg} ${cfg.text}`}>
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
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-100 hover:border-sky-200 disabled:opacity-60 px-3 py-1.5 rounded-lg transition-all"
                                  >
                                    <FiPlay size={12} /> Start
                                  </button>
                                )}
                                <button
                                  onClick={() => setOpenNoteFor(isNoteOpen ? null : task._id)}
                                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#113C37] bg-[#64D2B5] hover:bg-[#52C0A4] px-3.5 py-2 rounded-lg shadow-sm hover:shadow transition-all"
                                >
                                  <FiCheckCircle size={13} /> Complete
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-300 font-bold">—</span>
                            )}
                          </td>
                        </tr>

                        {/* Inline note row */}
                        {isNoteOpen && (
                          <tr className="bg-[#E8F3F1]/50 border-t-0 border-b border-slate-100">
                            <td colSpan={6} className="px-6 py-4">
                              <label className="block text-xs font-bold text-[#18554E] mb-2">
                                What did you complete? Add a note before submitting.
                              </label>
                              <textarea
                                rows={2}
                                autoFocus
                                placeholder="e.g. Finished the attendance report and shared it in the HR drive..."
                                value={noteDrafts[task._id] ?? ''}
                                onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [task._id]: e.target.value }))}
                                className="w-full px-4 py-3 bg-white border border-[#D1E8E4] rounded-xl text-sm text-[#18554E] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#64D2B5] transition-all resize-none shadow-sm"
                              />
                              <div className="flex items-center gap-2 mt-3">
                                <button
                                  onClick={() => handleSubmitNote(task._id)}
                                  disabled={completeMutation.isPending}
                                  className="flex items-center gap-1.5 text-xs font-bold text-[#113C37] bg-[#64D2B5] hover:bg-[#52C0A4] disabled:opacity-60 px-4 py-2 rounded-lg shadow-sm hover:shadow transition-all"
                                >
                                  <FiSend size={13} />
                                  {completeMutation.isPending ? 'Submitting...' : 'Submit & complete'}
                                </button>
                                <button
                                  onClick={() => setOpenNoteFor(null)}
                                  className="text-xs font-bold text-slate-500 hover:text-[#18554E] hover:bg-white px-4 py-2 rounded-lg transition-all"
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

          <p className="text-xs font-medium text-slate-500">
            {pendingCount} pending · {tasks.length} total tasks
          </p>
        </>
      )}
    </div>
  );
};

export default EmployeeTasks;