import { lazy, Suspense } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiArrowLeft } from 'react-icons/fi';
import { Link, useParams } from 'react-router-dom';
import Alert from '../../Common/Alert/Alert';
import { useAlert } from '../../Common/Alert/useAlert';
import { clockTime, duration, errorMessage, shiftStatus, type Shift } from '../../Common/attendance';
import { shortDate } from '../../Common/chart';
import { Panel } from '../../Common/charts';
import FacePhoto from '../../Common/FacePhoto';
import type { Route } from '../../Common/RouteMap';
import { EmptyState, Loading } from '../../Common/ui';
import useAxiosHr from '../../URI/useAxiosHr';

const RouteMap = lazy(() => import('../../Common/RouteMap'));

interface ShiftDetail {
  shift: Shift & { employee: { name: string; department: string } | null };
  photos: string[];
  registeredPhoto: string | null;
  route: Route;
}

const HrShift = () => {
  const { id } = useParams();
  const api = useAxiosHr();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();

  const { data, isLoading, isError } = useQuery<ShiftDetail>({
    queryKey: ['shift', id],
    queryFn: async () => (await api.get(`/attendance/${id}`)).data,
    refetchInterval: (q) => (q.state.data?.shift.open ? 60_000 : false),
  });

  const review = useMutation({
    mutationFn: (decision: 'approved' | 'rejected') => api.patch(`/attendance/${id}/review`, { decision }),
    onError: (err) => showAlert({ type: 'error', title: 'Not saved', message: errorMessage(err, 'Please try again'), duration: 6 }),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['shift', id] });
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
    },
  });

  if (isLoading) return <Loading label="Loading shift" />;
  if (isError || !data) {
    return (
      <div className="card">
        <EmptyState title="Shift not found">
          <Link to="/dashboard/hr/attendance" className="btn btn-secondary">
            All attendance
          </Link>
        </EmptyState>
      </div>
    );
  }

  const { shift, photos, registeredPhoto, route } = data;
  const seen = route.pieces.length > 0;
  const figures = [
    ['Clocked in', clockTime(shift.clockInAt)],
    ['Clocked out', shift.clockOutAt ? clockTime(shift.clockOutAt) : 'At work'],
    ['Time worked', duration(shift.clockInAt, shift.clockOutAt ?? new Date())],
    ['Distance seen', `${(route.distance / 1000).toFixed(1)} km`],
  ];

  return (
    <div className="space-y-6">
      {alert && <Alert {...alert} onClose={hideAlert} />}
      <div>
        <Link to="/dashboard/hr/attendance" className="inline-flex items-center gap-2 text-[13px] text-ink-2 hover:text-ink">
          <FiArrowLeft size={14} /> Attendance
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="page-title">{shift.employee?.name ?? 'Removed user'}</h1>
          <span className={`badge ${shiftStatus[shift.status].badge}`}>{shiftStatus[shift.status].label}</span>
        </div>
        <p className="mt-1 text-ink-2">
          {shift.employee?.department}, {shortDate(shift.clockInAt)}
          {shift.autoClosed && '. Forgot to clock out, closed at the last known place'}
        </p>
      </div>

      <dl className="card grid grid-cols-2 lg:grid-cols-4">
        {figures.map(([label, value], i) => (
          <div key={label} className={`border-line p-5 ${i % 2 ? 'border-l' : ''} ${i > 1 ? 'border-t lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
            <dt className="text-ink-2">{label}</dt>
            <dd className="mt-2 text-2xl font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <section className="card overflow-hidden xl:col-span-2">
          <h2 className="border-b border-line px-6 py-4 text-base font-medium text-ink">Route</h2>
          {seen ? (
            <Suspense fallback={<Loading label="Loading map" />}>
              <RouteMap route={route} open={shift.open} />
            </Suspense>
          ) : (
            <EmptyState title="No usable location for this shift" hint="Locations are deleted after 90 days, and very rough ones are left out" />
          )}
        </section>

        <div className="space-y-6">
          <Panel title="Face" note={shift.faceScore === null ? undefined : `Similarity ${Math.round(shift.faceScore * 100)} of 100`}>
            <div className="grid grid-cols-2 gap-3">
              <FacePhoto id={registeredPhoto} label="Registered" />
              {photos.length ? (
                photos.map((p, i) => <FacePhoto key={p} id={p} label={i ? `Head turn ${i}` : 'At clock in'} />)
              ) : (
                <FacePhoto id={null} label="At clock in, deleted" />
              )}
            </div>
            {shift.status === 'review' && (
              <div className="mt-5 border-t border-line pt-5">
                <p className="text-ink">{shift.reviewReason}</p>
                <p className="mt-1 text-ink-2">Is it the same person?</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={review.isPending} onClick={() => review.mutate('approved')} className="btn btn-sm btn-primary">
                    Yes, approve
                  </button>
                  <button type="button" disabled={review.isPending} onClick={() => review.mutate('rejected')} className="btn btn-sm btn-danger">
                    No, reject
                  </button>
                </div>
              </div>
            )}
          </Panel>

          <Panel title="Stops" note="5 minutes or longer in one place">
            {route.stops.length === 0 ? (
              <p className="text-ink-2">No long stops seen</p>
            ) : (
              <ol className="-my-3 max-h-72 divide-y divide-line overflow-y-auto">
                {route.stops.map((s, i) => (
                  <li key={s.from} className="flex items-center gap-3 py-3">
                    <span className="flex size-6 items-center justify-center bg-accent-soft font-mono text-xs text-accent-ink">{i + 1}</span>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lng}#map=18/${s.lat}/${s.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 font-mono text-[13px] text-ink hover:underline"
                    >
                      {clockTime(s.from)} to {clockTime(s.to)}
                    </a>
                    <span className="text-[13px] text-ink-2">{duration(s.from, s.to)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          {route.gaps.length > 0 && (
            <Panel title="No location" note="The phone was locked, offline or had location off">
              <ul className="-my-3 max-h-72 divide-y divide-line overflow-y-auto">
                {route.gaps.map((g) => (
                  <li key={g.from} className="flex justify-between gap-3 py-3">
                    <span className="font-mono text-[13px] text-ink">
                      {clockTime(g.from)} to {clockTime(g.to)}
                    </span>
                    <span className="text-[13px] text-bad">{duration(g.from, g.to)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
};

export default HrShift;
