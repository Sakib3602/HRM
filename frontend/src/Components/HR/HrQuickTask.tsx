import React, { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import {
  FiClipboard,
  FiTrash2,
  FiClock,
  FiCheckCircle,
  FiLoader,
  FiAlertTriangle,
  FiInbox,
} from 'react-icons/fi';
import { Avatar, EmptyState, Loading } from '../../Common/ui';
import useAxiosHr from '../../URI/useAxiosHr';
import { useAlert } from '../../Common/Alert/useAlert';
import Alert from '../../Common/Alert/Alert';

interface TaskFormValues {
  title: string;
  description: string;
  assignedTo: string;
  dueDate: string;
}

interface EmployeeOption {
  _id: string;
  name: string;
  email: string;
  department: string;
  role: string;
}

interface Task {
  _id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'completed';
  dueDate: string;
  completionNote?: string;
  assignedTo: { _id: string; name: string; email: string; department: string };
  createdBy: { _id: string; name: string };
  createdAt: string;
}

type EffectiveStatus = Task['status'] | 'overdue';

const statusConfig: Record<
  EffectiveStatus,
  { label: string; bg: string; text: string; dot: string; icon: React.ReactNode }
> = {
  pending: { label: 'Pending', bg: 'bg-raised', text: 'text-ink-2', dot: 'bg-ink-3', icon: <FiClock size={12} /> },
  'in-progress': { label: 'In progress', bg: 'bg-info-soft', text: 'text-info', dot: 'bg-info', icon: <FiLoader size={12} /> },
  completed: { label: 'Completed', bg: 'bg-ok-soft', text: 'text-ok', dot: 'bg-ok', icon: <FiCheckCircle size={12} /> },
  overdue: { label: 'Overdue', bg: 'bg-bad-soft', text: 'text-bad', dot: 'bg-bad', icon: <FiAlertTriangle size={12} /> },
};

const isTaskOverdue = (task: Task): boolean => {
  if (task.status === 'completed') return false;
  return new Date(task.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);
};

const getEffectiveStatus = (task: Task): EffectiveStatus => (isTaskOverdue(task) ? 'overdue' : task.status);

const formatDueDate = (dateStr: string) => {
  const due = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);

  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const formatted = due.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  if (diffDays === 0) return { formatted, relative: 'Due today' };
  if (diffDays === 1) return { formatted, relative: 'Due tomorrow' };
  if (diffDays > 1) return { formatted, relative: `In ${diffDays} days` };
  return { formatted, relative: `${Math.abs(diffDays)} day${Math.abs(diffDays) > 1 ? 's' : ''} overdue` };
};

const HrQuickTask: React.FC = () => {
  const axiosHr = useAxiosHr();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'in-progress' | 'completed'>('all');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TaskFormValues>();

  const { data: employees = [] } = useQuery<EmployeeOption[]>({
    queryKey: ['all-users-dropdown'],
    queryFn: async () => {
      const res = await axiosHr.get('/users/allUsers');
      return res.data.users;
    },
  });

  const assignableEmployees = useMemo(
    () => employees.filter((employee) => employee.role === 'employee'),
    [employees]
  );

  const { data: tasks = [], isLoading } = useQuery<Task[]>({
    queryKey: ['tasks'],
    queryFn: async () => {
      const res = await axiosHr.get('/tasks');
      return res.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: TaskFormValues) => {
      const res = await axiosHr.post('/tasks', data);
      return res.data;
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Task assigned', message: 'The task has been assigned successfully.', duration: 3 });
      reset();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err: AxiosError<{ message?: string }>) => {
      showAlert({
        type: 'error',
        title: 'Failed to assign',
        message: err?.response?.data?.message || 'Something went wrong.',
        duration: 4,
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await axiosHr.patch(`/tasks/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      setDeletingId(id);
      await axiosHr.delete(`/tasks/${id}`);
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Task removed', message: 'The task has been deleted.', duration: 3 });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onSettled: () => setDeletingId(null),
  });

  const onSubmit = (data: TaskFormValues) => {
    createMutation.mutate(data);
  };

  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      const aOverdue = isTaskOverdue(a);
      const bOverdue = isTaskOverdue(b);
      if (aOverdue && !bOverdue) return -1;
      if (!aOverdue && bOverdue) return 1;
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    if (statusFilter === 'all') return sortedTasks;
    return sortedTasks.filter((task) => task.status === statusFilter);
  }, [sortedTasks, statusFilter]);

  const filterCounts = useMemo(
    () => ({
      all: tasks.length,
      pending: tasks.filter((t) => t.status === 'pending').length,
      'in-progress': tasks.filter((t) => t.status === 'in-progress').length,
      completed: tasks.filter((t) => t.status === 'completed').length,
    }),
    [tasks]
  );

  const overdueCount = tasks.filter(isTaskOverdue).length;

  return (
    <div className="space-y-6">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Quick task</h1>
          <p className="mt-1 text-ink-2">Assign tasks to your team and track their progress</p>
        </div>
      </div>

      {/* Assign Task Form */}
      <div className="card p-6">
        <div className="flex items-center mb-5">
          <h2 className="text-base font-medium text-ink">Assign a new task</h2>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
          <div className="sm:col-span-2">
            <label className="label">Task title</label>
            <input
              type="text"
              placeholder="e.g. Service AC units at Banani site"
              className="field"
              {...register('title', { required: 'Title is required' })}
            />
            {errors.title && <p className="field-error">{errors.title.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <label className="label">Description</label>
            <textarea
              rows={3}
              placeholder="Task details"
              className="field"
              {...register('description', { required: 'Description is required' })}
            />
            {errors.description && <p className="field-error">{errors.description.message}</p>}
          </div>

          <div>
            <label className="label">Assign to</label>
            <select
              className="field"
              {...register('assignedTo', { required: 'Please select an employee' })}
            >
              <option value="">Select employee</option>
              {assignableEmployees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.name}, {emp.department}
                </option>
              ))}
            </select>
            {assignableEmployees.length === 0 && (
              <p className="text-accent-ink text-xs mt-1">No active employees available to assign tasks.</p>
            )}
            {errors.assignedTo && <p className="field-error">{errors.assignedTo.message}</p>}
          </div>

          <div>
            <label className="label">Due date</label>
            <input
              type="date"
              className="field"
              {...register('dueDate', { required: 'Due date is required' })}
            />
            {errors.dueDate && <p className="field-error">{errors.dueDate.message}</p>}
          </div>

          <div className="sm:col-span-2 pt-1">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="btn btn-primary"
            >
              <FiClipboard size={16} />
              {createMutation.isPending ? 'Assigning' : 'Assign task'}
            </button>
          </div>
        </form>
      </div>

      {/* Task List Table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-line">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-medium text-ink">All tasks</h2>
            {overdueCount > 0 && (
              <span className="badge bg-bad-soft text-bad">
                <FiAlertTriangle size={12} />
                {overdueCount} overdue
              </span>
            )}
          </div>

          {/* Filter toggle */}
          <div className="-ml-3 flex flex-wrap gap-1">
            {(['all', 'pending', 'in-progress', 'completed'] as const).map((key) => (
              <button
                key={key}
                onClick={() => setStatusFilter(key)}
                className={`h-8 px-3 text-[13px] transition-colors ${statusFilter === key ? 'bg-raised font-medium text-ink' : 'text-ink-2 hover:text-ink'}`}
              >
                {key === 'all' ? 'All' : key === 'in-progress' ? 'In progress' : key.charAt(0).toUpperCase() + key.slice(1)}
                <span className="ml-2 font-mono text-xs text-ink-3">
                  {filterCounts[key]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <Loading label="Loading tasks" />
        ) : filteredTasks.length === 0 ? (
          <EmptyState icon={<FiInbox size={24} />} title="No tasks found for this filter" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Assigned to</th>
                  <th>Due date</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map((task) => {
                  const effectiveStatus = getEffectiveStatus(task);
                  const cfg = statusConfig[effectiveStatus];
                  const overdue = effectiveStatus === 'overdue';
                  const dueInfo = formatDueDate(task.dueDate);

                  return (
                    <tr
                      key={task._id}
                      
                    >
                      <td>
                        <div className="flex items-start gap-2.5">
                          <div>
                            <p className="font-medium text-ink">{task.title}</p>
                            <p className="text-ink-2 text-xs mt-0.5 max-w-xs line-clamp-1">{task.description}</p>
                            {task.status === 'completed' && task.completionNote && (
                              <p className="text-ok text-xs mt-1.5 bg-ok-soft border border-transparent px-2 py-1 max-w-xs">
                                <span className="font-medium">Note: </span>
                                {task.completionNote}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={task.assignedTo?.name} />
                          <div>
                            <p className="font-medium text-ink">{task.assignedTo?.name}</p>
                            <p className="text-xs text-ink-2">{task.assignedTo?.department}</p>
                          </div>
                        </div>
                      </td>

                      <td>
                        <p className={`font-medium ${overdue ? 'text-bad' : 'text-ink'}`}>{dueInfo.formatted}</p>
                        <p className={`text-xs mt-0.5 ${overdue ? 'text-bad font-medium' : 'text-ink-3'}`}>
                          {task.status === 'completed' ? 'Finished' : dueInfo.relative}
                        </p>
                      </td>

                      <td>
                        <div className="relative inline-block">
                          <select
                            value={task.status}
                            onChange={(e) => statusMutation.mutate({ id: task._id, status: e.target.value })}
                            className={`appearance-none pl-6 pr-7 py-1.5 text-xs font-medium border-0 cursor-pointer ${cfg.bg} ${cfg.text}`}
                          >
                            <option value="pending">Pending</option>
                            <option value="in-progress">In progress</option>
                            <option value="completed">Completed</option>
                          </select>
                          <span className={`absolute left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 ${cfg.dot}`} />
                        </div>
                        {overdue && (
                          <p className="flex items-center gap-1 text-xs font-medium text-bad mt-1.5">
                            <FiAlertTriangle size={10} /> Overdue
                          </p>
                        )}
                      </td>

                      <td className="text-right">
                        <button
                          onClick={() => deleteMutation.mutate(task._id)}
                          disabled={deletingId === task._id}
                          className="btn btn-sm btn-danger"
                        >
                          <FiTrash2 size={13} />
                          {deletingId === task._id ? 'Removing' : 'Remove'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default HrQuickTask;