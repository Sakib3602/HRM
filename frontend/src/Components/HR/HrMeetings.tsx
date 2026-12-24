import React, { useState, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FiCalendar,
  FiSpeaker,
    FiTrash2,
  FiClock,
  FiInbox,
  FiChevronDown,
} from 'react-icons/fi';
import { Avatar, EmptyState, Loading } from '../../Common/ui';
import useAxiosHr from '../../URI/useAxiosHr';
import { useAlert } from '../../Common/Alert/useAlert';
import Alert from '../../Common/Alert/Alert';

interface EmployeeOption {
  _id: string;
  name: string;
  email: string;
  department: string;
  role: string;
}

interface AnnouncementFormValues {
  title: string;
  description: string;
}

interface MeetingFormValues {
  title: string;
  description: string;
  date: string;
  time: string;
  employeeId: string[];
}

interface Announcement {
  _id: string;
  title: string;
  description: string;
  createdBy: { name: string };
  createdAt: string;
}

interface Meeting {
  _id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  employeeId: { _id: string; name: string; department: string }[];
  createdBy: { name: string };
}


// date comes from the API as a full ISO string, so only its day part is joined with the time
const meetingTime = (m: Meeting) => new Date(`${m.date.slice(0, 10)}T${m.time}`).getTime();

const isMeetingPast = (m: Meeting) => meetingTime(m) < Date.now();

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const formatTime12h = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m.toString().padStart(2, '0')} ${period}`;
};

const HrMeeting: React.FC = () => {
  const axiosHr = useAxiosHr();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();
  const [deletingAnnouncementId, setDeletingAnnouncementId] = useState<string | null>(null);
  const [deletingMeetingId, setDeletingMeetingId] = useState<string | null>(null);
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [showMeetingForm, setShowMeetingForm] = useState(false);

  const { data: employees = [] } = useQuery<EmployeeOption[]>({
    queryKey: ['all-users-dropdown'],
    queryFn: async () => {
      const res = await axiosHr.get('/users/allUsers');
      return res.data.users;
    },
  });

  // ---------- Announcement ----------
  const {
    register: registerAnnouncement,
    handleSubmit: handleSubmitAnnouncement,
    reset: resetAnnouncement,
    formState: { errors: announcementErrors },
  } = useForm<AnnouncementFormValues>();

  const { data: announcements = [], isLoading: loadingAnnouncements } = useQuery<Announcement[]>({
    queryKey: ['announcements'],
    queryFn: async () => {
      const res = await axiosHr.get('/announcements');
      return res.data;
    },
  });

  const createAnnouncementMutation = useMutation({
    mutationFn: async (data: AnnouncementFormValues) => {
      const res = await axiosHr.post('/announcements', data);
      return res.data;
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Announcement posted', message: 'Your announcement is now live.', duration: 3 });
      resetAnnouncement();
      setShowAnnouncementForm(false);
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
    onError: (err: any) => {
      showAlert({
        type: 'error',
        title: 'Failed to post',
        message: err?.response?.data?.message || 'Something went wrong.',
        duration: 4,
      });
    },
  });

  const deleteAnnouncementMutation = useMutation({
    mutationFn: async (id: string) => {
      setDeletingAnnouncementId(id);
      await axiosHr.delete(`/announcements/${id}`);
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Removed', message: 'Announcement deleted.', duration: 2 });
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
    onSettled: () => setDeletingAnnouncementId(null),
  });

  // ---------- Meeting ----------
  const {
    register: registerMeeting,
    handleSubmit: handleSubmitMeeting,
    reset: resetMeeting,
    control,
    formState: { errors: meetingErrors },
  } = useForm<MeetingFormValues>({ defaultValues: { employeeId: [] } });

  const { data: meetings = [], isLoading: loadingMeetings } = useQuery<Meeting[]>({
    queryKey: ['meetings'],
    queryFn: async () => {
      const res = await axiosHr.get('/meetings');
      return res.data;
    },
  });

  const sortedMeetings = useMemo(
    () => [...meetings].sort((a, b) => meetingTime(a) - meetingTime(b)),
    [meetings]
  );

  const createMeetingMutation = useMutation({
    mutationFn: async (data: MeetingFormValues) => {
      const res = await axiosHr.post('/meetings', data);
      return res.data;
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Meeting scheduled', message: 'It is now on the list for everyone you invited.', duration: 3 });
      resetMeeting();
      setShowMeetingForm(false);
      queryClient.invalidateQueries({ queryKey: ['meetings'] });
    },
    onError: (err: any) => {
      showAlert({
        type: 'error',
        title: 'Failed to schedule',
        message: err?.response?.data?.message || 'Something went wrong.',
        duration: 4,
      });
    },
  });

  const deleteMeetingMutation = useMutation({
    mutationFn: async (id: string) => {
      setDeletingMeetingId(id);
      await axiosHr.delete(`/meetings/${id}`);
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Removed', message: 'Meeting cancelled.', duration: 2 });
      queryClient.invalidateQueries({ queryKey: ['meetings'] });
    },
    onSettled: () => setDeletingMeetingId(null),
  });

  return (
    <div className="space-y-6">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      <div>
        <h1 className="page-title">Meetings and announcements</h1>
        <p className="mt-1 text-ink-2">Schedule meetings and post company-wide announcements</p>
      </div>

      {/* ================= ANNOUNCEMENTS ================= */}
      <div className="card overflow-hidden">
        <button
          onClick={() => setShowAnnouncementForm((v) => !v)}
          className="w-full flex items-center justify-between px-6 py-5 hover:bg-raised transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="text-left">
              <h2 className="text-base font-medium text-ink">Announcements</h2>
              <p className="text-xs text-ink-3">{announcements.length} posted</p>
            </div>
          </div>
          <span className="flex items-center gap-2 text-[13px] text-ink-2">
            {showAnnouncementForm ? 'Close form' : 'Add new'}
            <FiChevronDown size={16} className={`transition-transform ${showAnnouncementForm ? 'rotate-180' : ''}`} />
          </span>
        </button>

        {showAnnouncementForm && (
          <div className="px-6 pb-6 border-t border-line pt-5">
            <form onSubmit={handleSubmitAnnouncement((data) => createAnnouncementMutation.mutate(data))} className="grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
              <div>
                <label className="label">Title</label>
                <input
                  type="text"
                  placeholder="e.g. Office closed on Friday"
                  className="field"
                  {...registerAnnouncement('title', { required: 'Title is required' })}
                />
                {announcementErrors.title && <p className="field-error">{announcementErrors.title.message}</p>}
              </div>
              <div className="sm:row-span-2">
                <label className="label">Description</label>
                <textarea
                  rows={4}
                  placeholder="Announcement details"
                  className="field"
                  {...registerAnnouncement('description', { required: 'Description is required' })}
                />
                {announcementErrors.description && (
                  <p className="field-error">{announcementErrors.description.message}</p>
                )}
              </div>
              <div>
                <button
                  type="submit"
                  disabled={createAnnouncementMutation.isPending}
                  className="btn btn-primary"
                >
                  <FiSpeaker size={15} />
                  {createAnnouncementMutation.isPending ? 'Posting' : 'Post announcement'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Announcements Table */}
        {loadingAnnouncements ? (
          <Loading label="Loading" />
        ) : announcements.length === 0 ? (
          <EmptyState icon={<FiInbox size={24} />} title="No announcements posted yet" />
        ) : (
          <div className="overflow-x-auto border-t border-line">
            <table className="table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Posted by</th>
                  <th>Date</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {announcements.map((a) => (
                  <tr key={a._id} className="border-b border-line last:border-0 hover:bg-raised transition-colors">
                    <td>
                      <p className="font-medium text-ink">{a.title}</p>
                      <p className="text-xs text-ink-2 mt-1 max-w-md">{a.description}</p>
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={a.createdBy?.name} size="sm" />
                        <span className="text-ink">{a.createdBy?.name}</span>
                      </div>
                    </td>
                    <td className="text-ink-2">{formatDate(a.createdAt)}</td>
                    <td className="text-right">
                      <button
                        onClick={() => deleteAnnouncementMutation.mutate(a._id)}
                        disabled={deletingAnnouncementId === a._id}
                        className="btn btn-sm btn-danger"
                      >
                        <FiTrash2 size={13} />
                        {deletingAnnouncementId === a._id ? 'Removing' : 'Remove'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= MEETINGS ================= */}
      <div className="card overflow-hidden">
        <button
          onClick={() => setShowMeetingForm((v) => !v)}
          className="w-full flex items-center justify-between px-6 py-5 hover:bg-raised transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="text-left">
              <h2 className="text-base font-medium text-ink">Meetings</h2>
              <p className="text-xs text-ink-3">{meetings.length} scheduled</p>
            </div>
          </div>
          <span className="flex items-center gap-2 text-[13px] text-ink-2">
            {showMeetingForm ? 'Close form' : 'Add new'}
            <FiChevronDown size={16} className={`transition-transform ${showMeetingForm ? 'rotate-180' : ''}`} />
          </span>
        </button>

        {showMeetingForm && (
          <div className="px-6 pb-6 border-t border-line pt-5">
            <form onSubmit={handleSubmitMeeting((data) => createMeetingMutation.mutate(data))} className="grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
              <div>
                <label className="label">Title</label>
                <input
                  type="text"
                  placeholder="e.g. Weekly safety briefing"
                  className="field"
                  {...registerMeeting('title', { required: 'Title is required' })}
                />
                {meetingErrors.title && <p className="field-error">{meetingErrors.title.message}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Date</label>
                  <input
                    type="date"
                    className="field"
                    {...registerMeeting('date', { required: 'Date is required' })}
                  />
                  {meetingErrors.date && <p className="field-error">{meetingErrors.date.message}</p>}
                </div>
                <div>
                  <label className="label">Time</label>
                  <input
                    type="time"
                    className="field"
                    {...registerMeeting('time', { required: 'Time is required' })}
                  />
                  {meetingErrors.time && <p className="field-error">{meetingErrors.time.message}</p>}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="label">Description</label>
                <textarea
                  rows={2}
                  placeholder="Agenda"
                  className="field"
                  {...registerMeeting('description', { required: 'Description is required' })}
                />
                {meetingErrors.description && <p className="field-error">{meetingErrors.description.message}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="label">
                  Invite employees
                </label>
                <Controller
                  name="employeeId"
                  control={control}
                  rules={{ validate: (v) => v.length > 0 || 'Select at least one employee' }}
                  render={({ field }) => (
                    <div className="border border-line max-h-40 overflow-y-auto p-2">
                      {employees.length === 0 ? (
                        <p className="text-xs text-ink-3 p-2">No employees found.</p>
                      ) : (
                        employees.map((emp) => {
                          const checked = field.value.includes(emp._id);
                          return (
                            <label
                              key={emp._id}
                              className={`flex items-center gap-2.5 px-2.5 py-2 cursor-pointer text-sm transition-colors ${
                                checked ? 'bg-raised' : 'hover:bg-raised'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) field.onChange([...field.value, emp._id]);
                                  else field.onChange(field.value.filter((id) => id !== emp._id));
                                }}
                                className="size-4 shrink-0"
                              />
                              <span className="text-ink">{emp.name}</span>
                              <span className="text-ink-3 text-xs">{emp.department}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  )}
                />
                {meetingErrors.employeeId && <p className="field-error">{meetingErrors.employeeId.message}</p>}
              </div>

              <div>
                <button
                  type="submit"
                  disabled={createMeetingMutation.isPending}
                  className="btn btn-primary"
                >
                  <FiCalendar size={15} />
                  {createMeetingMutation.isPending ? 'Scheduling' : 'Schedule meeting'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Meetings Table */}
        {loadingMeetings ? (
          <Loading label="Loading" />
        ) : sortedMeetings.length === 0 ? (
          <EmptyState icon={<FiInbox size={24} />} title="No meetings scheduled yet" />
        ) : (
          <div className="overflow-x-auto border-t border-line">
            <table className="table">
              <thead>
                <tr>
                  <th>Meeting</th>
                  <th>Date and time</th>
                  <th>Attendees</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {sortedMeetings.map((m) => {
                  const past = isMeetingPast(m);
                  return (
                    <tr key={m._id} className="border-b border-line last:border-0 hover:bg-raised transition-colors">
                      <td>
                        <p className="font-medium text-ink">{m.title}</p>
                        <p className="text-xs text-ink-2 mt-1 max-w-xs line-clamp-1">{m.description}</p>
                        <p className="text-xs text-ink-3 mt-1">By {m.createdBy?.name}</p>
                      </td>

                      <td>
                        <p className="font-medium text-ink flex items-center gap-1.5">
                          <FiCalendar size={12} className="text-ink-3" /> {formatDate(m.date)}
                        </p>
                        <p className="text-xs text-ink-2 mt-0.5 flex items-center gap-1.5">
                          <FiClock size={12} className="text-ink-3" /> {formatTime12h(m.time)}
                        </p>
                      </td>

                      <td>
                        <div className="flex items-center -space-x-1">
                          {m.employeeId?.slice(0, 4).map((emp) => (
                            <span key={emp._id} title={`${emp.name}, ${emp.department}`} className="ring-2 ring-card">
                              <Avatar name={emp.name} size="sm" />
                            </span>
                          ))}
                          {m.employeeId?.length > 4 && (
                            <div className="flex size-7 items-center justify-center bg-raised font-mono text-[11px] text-ink-2 ring-2 ring-card">
                              +{m.employeeId.length - 4}
                            </div>
                          )}
                        </div>
                      </td>

                      <td>
                        <span className={`badge ${past ? '' : 'bg-accent-soft text-accent-ink'}`}>
                          {past ? 'Completed' : 'Upcoming'}
                        </span>
                      </td>

                      <td className="text-right">
                        <button
                          onClick={() => deleteMeetingMutation.mutate(m._id)}
                          disabled={deletingMeetingId === m._id}
                          className="btn btn-sm btn-danger"
                        >
                          <FiTrash2 size={13} />
                          {deletingMeetingId === m._id ? 'Removing' : 'Cancel'}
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

export default HrMeeting;