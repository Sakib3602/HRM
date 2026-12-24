import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import Alert from '../../Common/Alert/Alert';
import { useAlert } from '../../Common/Alert/useAlert';
import { clockTime, duration, errorMessage, shiftStatus, type Shift } from '../../Common/attendance';
import { dayKey, shortDate } from '../../Common/chart';
import FacePhoto from '../../Common/FacePhoto';
import { Avatar, EmptyState, Loading } from '../../Common/ui';
import useAxiosHr from '../../URI/useAxiosHr';

interface Person {
  _id: string;
  name: string;
  department: string;
  role?: string;
}
type HrShift = Shift & { employee: Person | null };
interface Face {
  _id: string;
  employee: Person;
  status: 'pending' | 'approved';
  photo: string | null;
}

const HrAttendance = () => {
  const api = useAxiosHr();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();
  const [day, setDay] = useState(() => dayKey(new Date()));
  const today = dayKey(new Date());

  const shifts = useQuery<HrShift[]>({
    queryKey: ['shifts', day],
    queryFn: async () => {
      const from = new Date(`${day}T00:00`);
      const to = new Date(from);
      to.setDate(to.getDate() + 1);
      return (await api.get('/attendance', { params: { from: from.toISOString(), to: to.toISOString() } })).data;
    },
    refetchInterval: 60_000,
  });
  const review = useQuery<HrShift[]>({
    queryKey: ['shifts', 'review'],
    queryFn: async () => (await api.get('/attendance', { params: { status: 'review' } })).data,
    refetchInterval: 60_000,
  });
  const faces = useQuery<Face[]>({
    queryKey: ['faces'],
    queryFn: async () => (await api.get('/face')).data,
    refetchInterval: 60_000,
  });
  const people = useQuery<Person[]>({
    queryKey: ['all-users-dropdown'],
    queryFn: async () => (await api.get('/users/allUsers')).data.users,
  });

  const decide = useMutation({
    mutationFn: ({ employee, decision }: { employee: string; decision: 'approved' | 'rejected' }) => api.patch(`/face/${employee}`, { decision }),
    onSuccess: (_res, { decision }) =>
      showAlert({
        type: 'success',
        title: decision === 'approved' ? 'Face approved' : 'Face removed',
        message: decision === 'approved' ? 'This employee can clock in now' : 'This employee has to register again',
        duration: 4,
      }),
    onError: (err) => showAlert({ type: 'error', title: 'Not saved', message: errorMessage(err, 'Please try again'), duration: 6 }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['faces'] }),
  });

  const all = [shifts, review, faces, people];
  if (all.some((q) => q.isError)) {
    return (
      <div className="card">
        <EmptyState title="Could not load attendance" hint="Check that the server is running, then reload the page" />
      </div>
    );
  }
  if ([review, faces, people].some((q) => q.isLoading)) return <Loading label="Loading attendance" />;

  const list = shifts.data ?? [];
  const pending = faces.data!.filter((f) => f.status === 'pending');
  const registered = faces.data!.filter((f) => f.status === 'approved');
  const came = new Set(list.map((s) => s.employee?._id));
  const absent = people.data!.filter((p) => p.role === 'employee' && !came.has(p._id));

  return (
    <div className="space-y-6">
      {alert && <Alert {...alert} onClose={hideAlert} />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Attendance</h1>
          <p className="mt-1 text-ink-2">Who clocked in, and where they went</p>
        </div>
        <div>
          <label htmlFor="day" className="sr-only">
            Day
          </label>
          <input id="day" type="date" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} className="field w-44" />
        </div>
      </div>

      {(review.data!.length > 0 || pending.length > 0) && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          {review.data!.length > 0 && (
            <section className="card overflow-hidden">
              <h2 className="border-b border-line px-6 py-4 text-base font-medium text-ink">Clock ins to check</h2>
              <ul className="divide-y divide-line">
                {review.data!.map((s) => (
                  <li key={s._id} className="flex items-center justify-between gap-4 px-6 py-4">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{s.employee?.name ?? 'Removed user'}</p>
                      <p className="mt-0.5 text-[13px] text-ink-2">
                        {shortDate(s.clockInAt)}, {clockTime(s.clockInAt)}. {s.reviewReason}
                      </p>
                    </div>
                    <Link to={`/dashboard/hr/attendance/${s._id}`} className="btn btn-sm btn-primary">
                      Compare
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {pending.length > 0 && (
            <section className="card overflow-hidden">
              <h2 className="border-b border-line px-6 py-4 text-base font-medium text-ink">New faces to approve</h2>
              <ul className="divide-y divide-line">
                {pending.map((f) => (
                  <li key={f._id} className="flex flex-wrap items-start gap-4 px-6 py-4">
                    <FacePhoto id={f.photo} label="Registered now" className="w-32" />
                    <div className="min-w-40 flex-1">
                      <p className="font-medium text-ink">{f.employee.name}</p>
                      <p className="mt-0.5 text-[13px] text-ink-2">{f.employee.department}</p>
                      <p className="mt-3 text-ink-2">Is this really {f.employee.name}?</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={decide.isPending}
                          onClick={() => decide.mutate({ employee: f.employee._id, decision: 'approved' })}
                          className="btn btn-sm btn-primary"
                        >
                          Yes, approve
                        </button>
                        <button
                          type="button"
                          disabled={decide.isPending}
                          onClick={() => decide.mutate({ employee: f.employee._id, decision: 'rejected' })}
                          className="btn btn-sm btn-danger"
                        >
                          No, ask again
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-6 py-4">
          <h2 className="text-base font-medium text-ink">{day === today ? 'Today' : shortDate(`${day}T00:00`)}</h2>
          <p className="text-[13px] text-ink-2">
            {list.filter((s) => s.open).length} at work, {came.size} came in
          </p>
        </div>
        {shifts.isLoading ? (
          <Loading />
        ) : list.length === 0 ? (
          <EmptyState title="Nobody clocked in on this day" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>In</th>
                  <th>Out</th>
                  <th>Time worked</th>
                  <th>Face</th>
                  <th className="text-right">Route</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s._id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar name={s.employee?.name} size="sm" />
                        <div>
                          <p className="font-medium whitespace-nowrap text-ink">{s.employee?.name ?? 'Removed user'}</p>
                          <p className="text-xs text-ink-3">{s.employee?.department}</p>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono text-ink!">{clockTime(s.clockInAt)}</td>
                    <td className="font-mono text-ink!">
                      {s.clockOutAt ? clockTime(s.clockOutAt) : <span className="font-sans whitespace-nowrap text-ok">At work</span>}
                      {s.autoClosed && <p className="font-sans text-xs whitespace-nowrap text-bad">Forgot to clock out</p>}
                    </td>
                    <td className="whitespace-nowrap">{duration(s.clockInAt, s.clockOutAt ?? new Date())}</td>
                    <td>
                      <span className={`badge ${shiftStatus[s.status].badge}`}>{shiftStatus[s.status].label}</span>
                    </td>
                    <td className="text-right">
                      <Link to={`/dashboard/hr/attendance/${s._id}`} className="btn btn-sm btn-secondary">
                        Open map
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <h2 className="border-b border-line px-6 py-4 text-base font-medium text-ink">Not clocked in</h2>
          {absent.length === 0 ? (
            <EmptyState title="Everyone clocked in" />
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {absent.map((p) => (
                <li key={p._id} className="flex h-12 items-center gap-3 px-6">
                  <Avatar name={p.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-ink">{p.name}</span>
                  <span className="text-[13px] text-ink-3">{p.department}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card overflow-hidden">
          <h2 className="border-b border-line px-6 py-4 text-base font-medium text-ink">Registered faces</h2>
          {registered.length === 0 ? (
            <EmptyState title="No approved faces yet" hint="Employees register on their Clock in page" />
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {registered.map((f) => (
                <li key={f._id} className="flex h-12 items-center gap-3 px-6">
                  <Avatar name={f.employee.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-ink">{f.employee.name}</span>
                  <button
                    type="button"
                    disabled={decide.isPending}
                    title="Deletes this face, the employee registers again"
                    onClick={() => decide.mutate({ employee: f.employee._id, decision: 'rejected' })}
                    className="btn btn-sm btn-danger"
                  >
                    Reset
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default HrAttendance;
