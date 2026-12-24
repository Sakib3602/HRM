import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiClock, FiLoader, FiCheckCircle, FiAlertTriangle, FiSend, FiPlay } from 'react-icons/fi';
import { EmptyState, Loading } from '../../Common/ui';
import useAxiosEmployee from '../../URI/useAxiosEmployee';
import { useAlert } from '../../Common/Alert/useAlert';
import Alert from '../../Common/Alert/Alert';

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
  pending: { label: 'Pending', bg: 'bg-raised', text: 'text-ink-2', dot: 'bg-ink-3', icon: <FiClock size={12} /> },
  'in-progress': { label: 'In progress', bg: 'bg-info-soft', text: 'text-info', dot: 'bg-info', icon: <FiLoader size={12} /> },
  completed: { label: 'Completed', bg: 'bg-ok-soft', text: 'text-ok', dot: 'bg-ok', icon: <FiCheckCircle size={12} /> },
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
    <div className="space-y-6">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">My tasks</h1>
          <p className="mt-1 text-ink-2">Tasks assigned to you by HR</p>
        </div>
        {overdueCount > 0 && (
          <span className="badge bg-bad-soft text-bad">
            <FiAlertTriangle size={13} />
            {overdueCount} overdue
          </span>
        )}
      </div>

      {isLoading ? (
        <Loading label="Loading tasks" />
      ) : tasks.length === 0 ? (
        <EmptyState title="No tasks assigned yet" hint="New tasks from HR will appear here" />
      ) : (
        <>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Assigned by</th>
                    <th>Assigned</th>
                    <th>Due</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {tasks.map((task) => {
                    const overdue = isOverdue(task);
                    const cfg = statusConfig[task.status];
                    const isNoteOpen = openNoteFor === task._id;

                    return (
                      <React.Fragment key={task._id}>
                        <tr
                          
                        >
                          <td>
                            <div className="flex items-start gap-2.5">
                              <div>
                                <p className="font-medium text-ink">{task.title}</p>
                                <p className="text-ink-2 text-xs mt-1 max-w-xs line-clamp-2">{task.description}</p>
                                {task.status === 'completed' && task.completionNote && (
                                  <p className="text-ok text-xs mt-2 bg-ok-soft border border-transparent px-2.5 py-1.5 max-w-xs font-medium">
                                    <span className="font-medium">Note: </span>
                                    {task.completionNote}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="text-ink font-medium">{task.createdBy?.name}</td>

                          <td>
                            {formatDate(task.createdAt)}
                          </td>

                          <td>
                            <p className={`font-medium ${overdue ? 'text-bad' : 'text-ink'}`}>{formatDate(task.dueDate)}</p>
                            {overdue && (
                              <p className="flex items-center gap-1 text-xs font-medium text-bad mt-1">
                                <FiAlertTriangle size={11} /> Overdue
                              </p>
                            )}
                          </td>

                          <td>
                            <span className={`badge ${cfg.bg} ${cfg.text}`}>
                              <span className={`w-1.5 h-1.5 ${cfg.dot}`} />
                              {cfg.label}
                            </span>
                          </td>

                          <td className="text-right">
                            {task.status !== 'completed' ? (
                              <div className="flex items-center justify-end gap-2">
                                {task.status === 'pending' && (
                                  <button
                                    onClick={() => startProgressMutation.mutate(task._id)}
                                    disabled={startProgressMutation.isPending}
                                    className="btn btn-sm btn-secondary"
                                  >
                                    <FiPlay size={12} /> Start
                                  </button>
                                )}
                                <button
                                  onClick={() => setOpenNoteFor(isNoteOpen ? null : task._id)}
                                  className="btn btn-sm btn-primary"
                                >
                                  <FiCheckCircle size={13} /> Complete
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-ink-3 font-medium">—</span>
                            )}
                          </td>
                        </tr>

                        {/* Inline note row */}
                        {isNoteOpen && (
                          <tr className="bg-raised border-t-0 border-b border-line">
                            <td colSpan={6} >
                              <label className="label">
                                What did you complete? Add a note before submitting.
                              </label>
                              <textarea
                                rows={2}
                                autoFocus
                                placeholder="e.g. All 4 units serviced, one filter replaced"
                                value={noteDrafts[task._id] ?? ''}
                                onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [task._id]: e.target.value }))}
                                className="field"
                              />
                              <div className="flex items-center gap-2 mt-3">
                                <button
                                  onClick={() => handleSubmitNote(task._id)}
                                  disabled={completeMutation.isPending}
                                  className="btn btn-sm btn-primary"
                                >
                                  <FiSend size={13} />
                                  {completeMutation.isPending ? 'Submitting' : 'Submit & complete'}
                                </button>
                                <button
                                  onClick={() => setOpenNoteFor(null)}
                                  className="btn btn-sm btn-secondary"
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

          <p className="text-xs font-medium text-ink-2">
            {pendingCount} pending · {tasks.length} total tasks
          </p>
        </>
      )}
    </div>
  );
};

export default EmployeeTasks;