import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FiCamera, FiMapPin } from 'react-icons/fi';
import Alert from '../../Common/Alert/Alert';
import { useAlert } from '../../Common/Alert/useAlert';
import { clockTime, duration, errorMessage, getPlace, shiftStatus, type Place, type Shift } from '../../Common/attendance';
import { shortDate } from '../../Common/chart';
import FaceCapture, { type FaceStep } from '../../Common/FaceCapture';
import { EmptyState, Loading } from '../../Common/ui';
import useAxiosEmployee from '../../URI/useAxiosEmployee';

type FaceState = { status: 'none' | 'pending' | 'approved' | 'rejected'; steps: FaceStep[] };
type Capture = { kind: 'register'; steps: FaceStep[] } | { kind: 'clock-in'; steps: FaceStep[]; id: string; place: Place };

const photoForm = (photos: Blob[], fields: Record<string, string | number>) => {
  const form = new FormData();
  photos.forEach((p, i) => form.append('photos', p, `${i}.jpg`));
  Object.entries(fields).forEach(([key, value]) => form.append(key, String(value)));
  return form;
};

const EmClockInOut = () => {
  const api = useAxiosEmployee();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();
  const [capture, setCapture] = useState<Capture | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const face = useQuery<FaceState>({
    queryKey: ['my-face'],
    queryFn: async () => (await api.get('/face/me')).data,
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 30_000 : false),
  });
  const current = useQuery<Shift | null>({
    queryKey: ['current-shift'],
    queryFn: async () => (await api.get('/attendance/current')).data.shift,
  });
  const history = useQuery<Shift[]>({
    queryKey: ['my-shifts'],
    queryFn: async () => (await api.get('/attendance/my')).data,
  });

  const refresh = () => {
    for (const key of ['my-face', 'current-shift', 'my-shifts']) queryClient.invalidateQueries({ queryKey: [key] });
  };

  const register = useMutation({
    mutationFn: (photos: Blob[]) => api.post('/face', photoForm(photos, { consent: 'true' })),
    onSuccess: () => {
      refresh();
      showAlert({ type: 'success', title: 'Face registered', message: 'You can clock in once HR approves it', duration: 5 });
    },
    onError: (err) => showAlert({ type: 'error', title: 'Not registered', message: errorMessage(err, 'Please try again'), duration: 8 }),
    onSettled: () => setCapture(null),
  });

  // Location first: without it the face check would be for nothing
  const start = useMutation({
    mutationFn: async () => {
      const place = await getPlace();
      const { data } = await api.post('/attendance/challenge');
      return { kind: 'clock-in' as const, steps: data.steps as FaceStep[], id: data.id as string, place };
    },
    onSuccess: setCapture,
    onError: (err) => showAlert({ type: 'error', title: 'Cannot clock in', message: errorMessage(err, 'Please try again'), duration: 8 }),
  });

  const clockIn = useMutation({
    mutationFn: async ({ photos, id, place }: { photos: Blob[]; id: string; place: Place }) =>
      (await api.post('/attendance/clock-in', photoForm(photos, { challengeId: id, ...place }))).data.shift as Shift,
    onSuccess: (shift) => {
      queryClient.setQueryData(['current-shift'], shift);
      refresh();
      if (shift.status === 'review') {
        showAlert({ type: 'warning', title: 'Clocked in, HR will check', message: 'Your face could not be matched. You can start work', duration: 8 });
      } else {
        showAlert({ type: 'success', title: 'Clocked in', message: `Started at ${clockTime(shift.clockInAt)}`, duration: 4 });
      }
    },
    onError: (err) => {
      const left = (err as { response?: { data?: { triesLeft?: number } } }).response?.data?.triesLeft;
      const more = left ? `. ${left} ${left === 1 ? 'try' : 'tries'} left, then HR checks it` : '';
      showAlert({ type: 'error', title: 'Not clocked in', message: errorMessage(err, 'Please try again') + more, duration: 8 });
    },
    onSettled: () => setCapture(null),
  });

  const clockOut = useMutation({
    // Going home must always work, so a missing location does not stop it
    mutationFn: async () => (await api.post('/attendance/clock-out', await getPlace().catch(() => ({})))).data.shift as Shift,
    onSuccess: (shift) => {
      queryClient.setQueryData(['current-shift'], null);
      refresh();
      showAlert({ type: 'success', title: 'Clocked out', message: `You worked ${duration(shift.clockInAt, shift.clockOutAt!)}`, duration: 5 });
    },
    onError: (err) => {
      refresh();
      showAlert({ type: 'error', title: 'Not clocked out', message: errorMessage(err, 'Please try again'), duration: 8 });
    },
  });

  const onPhotos = (photos: Blob[]) => {
    if (capture?.kind === 'register') register.mutate(photos);
    else if (capture) clockIn.mutate({ photos, id: capture.id, place: capture.place });
  };

  if (face.isLoading || current.isLoading) return <Loading />;
  if (face.isError || current.isError) {
    return (
      <div className="card">
        <EmptyState title="Could not load your clock" hint="Check your connection, then reload the page" />
      </div>
    );
  }

  const shift = current.data;
  const status = face.data!.status;
  const checking = register.isPending || clockIn.isPending;

  return (
    <div className="space-y-6">
      {alert && <Alert {...alert} onClose={hideAlert} />}
      <h1 className="page-title">Clock in / out</h1>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {checking ? (
            <div className="card">
              <Loading label="Checking your face" />
            </div>
          ) : capture ? (
            <FaceCapture steps={capture.steps} onDone={onPhotos} onCancel={() => setCapture(null)} />
          ) : shift ? (
            <section className="card p-6">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-ink-2">
                  Clocked in at <span className="text-ink">{clockTime(shift.clockInAt)}</span>
                </p>
                <span className={`badge ${shiftStatus[shift.status].badge}`}>{shiftStatus[shift.status].label}</span>
              </div>
              <p className="mt-3 text-5xl font-medium tracking-tight text-ink">{duration(shift.clockInAt, now)}</p>
              <button type="button" onClick={() => clockOut.mutate()} disabled={clockOut.isPending} className="btn btn-primary mt-8 h-12 px-8 text-base">
                {clockOut.isPending ? 'Clocking out' : 'Clock out'}
              </button>
              <p className="mt-6 flex max-w-xl gap-2.5 border-t border-line pt-5 text-ink-2">
                <FiMapPin size={16} className="mt-0.5 shrink-0" />
                Your location is recorded until you clock out. Keep this site open with the screen on, a locked phone stops sharing it.
              </p>
            </section>
          ) : status === 'approved' ? (
            <section className="card p-6">
              <p className="text-ink-2">You are not clocked in</p>
              <p className="mt-3 text-5xl font-medium tracking-tight text-ink">{clockTime(now)}</p>
              <button type="button" onClick={() => start.mutate()} disabled={start.isPending} className="btn btn-primary mt-8 h-12 px-8 text-base">
                <FiCamera size={18} /> {start.isPending ? 'Finding your location' : 'Clock in'}
              </button>
              <p className="mt-6 max-w-xl border-t border-line pt-5 text-ink-2">
                You will look at the camera and move your head twice. Your location is recorded from clock in to clock out.
              </p>
            </section>
          ) : status === 'pending' ? (
            <section className="card">
              <EmptyState icon={<FiCamera size={24} />} title="Waiting for HR" hint="HR is checking your photo. You can clock in once it is approved" />
            </section>
          ) : (
            <section className="card p-6">
              <h2 className="text-base font-medium text-ink">Register your face</h2>
              <p className="mt-1 text-ink-2">
                {status === 'rejected' ? 'HR asked for a new photo. Use good light and take off your cap or mask' : 'You do this once, then HR approves it'}
              </p>
              <ul className="mt-5 max-w-xl list-[square] space-y-2 pl-5 text-ink-2">
                <li>Your face data and one photo are kept while you work here, and used only for clocking in</li>
                <li>Clock in photos are deleted after 30 days</li>
                <li>Your location is recorded only between clock in and clock out, and deleted after 90 days</li>
                <li>Only HR in your company can see them</li>
              </ul>
              <label className="mt-6 flex w-fit cursor-pointer items-center gap-3 text-ink">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />I agree to this
              </label>
              <button
                type="button"
                disabled={!agreed}
                onClick={() => setCapture({ kind: 'register', steps: face.data!.steps })}
                className="btn btn-primary mt-6"
              >
                <FiCamera size={16} /> Open camera
              </button>
            </section>
          )}
        </div>

        <section className="card overflow-hidden">
          <h2 className="border-b border-line px-6 py-4 text-base font-medium text-ink">Your last shifts</h2>
          {!history.data?.length ? (
            <EmptyState title="No shifts yet" />
          ) : (
            <ul className="max-h-[480px] divide-y divide-line overflow-y-auto">
              {history.data.map((s) => (
                <li key={s._id} className="flex items-start justify-between gap-4 px-6 py-3">
                  <div>
                    <p className="text-ink">{shortDate(s.clockInAt)}</p>
                    <p className="mt-0.5 font-mono text-[13px] text-ink-2">
                      {clockTime(s.clockInAt)} to {s.clockOutAt ? clockTime(s.clockOutAt) : 'now'}
                    </p>
                    {s.autoClosed && <p className="mt-0.5 text-[13px] text-bad">You did not clock out</p>}
                    {(s.status === 'review' || s.status === 'rejected') && (
                      <p className="mt-0.5 text-[13px] text-bad">{shiftStatus[s.status].label}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-ink-2">{duration(s.clockInAt, s.clockOutAt ?? now)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default EmClockInOut;
