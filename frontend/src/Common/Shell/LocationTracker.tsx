import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FiMapPin } from 'react-icons/fi';
import useAxiosEmployee from '../../URI/useAxiosEmployee';
import { getPlace, type Place, type Shift } from '../attendance';

type Point = Place & { at: string };

const EVERY_MS = 60_000;
const MOVE_METERS = 25;
const STORE = 'hrm-points';
const MAX_SEND = 200;

// Points wait in localStorage until the server has them, so a lost connection or a reload loses nothing
const readStore = (): Record<string, Point[]> => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}');
  } catch {
    return {};
  }
};
const writeStore = (store: Record<string, Point[]>) => {
  try {
    localStorage.setItem(STORE, JSON.stringify(store));
  } catch {
    // storage full or blocked: newer points are still sent while online
  }
};

const roughMeters = (a: Place, b: Place) => {
  const x = (b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(x, b.lat - a.lat) * 111_195;
};

/** Records the location while a shift is open. Shown in the top bar on every employee page */
const LocationTracker = () => {
  const api = useAxiosEmployee();
  const apiRef = useRef(api);
  const [problem, setProblem] = useState('');
  const { data: shift } = useQuery<Shift | null>({
    queryKey: ['current-shift'],
    queryFn: async () => (await api.get('/attendance/current')).data.shift,
    refetchInterval: 5 * EVERY_MS,
  });
  const shiftId = shift?.open ? shift._id : null;

  // Send what is waiting, also from shifts that have ended
  useEffect(() => {
    let sending = false;
    const flush = async () => {
      if (sending || !navigator.onLine) return;
      sending = true;
      try {
        for (const id of Object.keys(readStore())) {
          let batch = (readStore()[id] ?? []).slice(0, MAX_SEND);
          while (batch.length) {
            try {
              await apiRef.current.post(`/attendance/${id}/points`, { points: batch });
            } catch (err) {
              const status = (err as { response?: { status?: number } }).response?.status;
              if (status !== 404) return; // offline or server trouble: keep the points and try again later
            }
            const sent = new Set(batch.map((p) => p.at));
            const store = readStore();
            store[id] = (store[id] ?? []).filter((p) => !sent.has(p.at));
            if (!store[id].length) delete store[id];
            writeStore(store);
            batch = (store[id] ?? []).slice(0, MAX_SEND);
          }
        }
      } finally {
        sending = false;
      }
    };
    flush();
    const timer = setInterval(flush, EVERY_MS);
    window.addEventListener('online', flush);
    window.addEventListener('hrm-flush', flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', flush);
      window.removeEventListener('hrm-flush', flush);
    };
  }, []);

  useEffect(() => {
    if (!shiftId) return;
    let last: Point | null = null;
    let stopped = false;
    const save = (place: Place) => {
      if (stopped) return;
      last = { ...place, at: new Date().toISOString() };
      const store = readStore();
      writeStore({ ...store, [shiftId]: [...(store[shiftId] ?? []), last] });
      setProblem('');
      window.dispatchEvent(new Event('hrm-flush'));
    };

    const tick = () => getPlace().then(save, (err: Error) => !stopped && setProblem(err.message));
    tick();
    const timer = setInterval(tick, EVERY_MS);
    const watch = navigator.geolocation?.watchPosition(
      ({ coords }) => {
        const place = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
        if (last && roughMeters(last, place) >= Math.max(MOVE_METERS, place.accuracy)) save(place);
      },
      () => {},
      { enableHighAccuracy: true }
    );

    // Keep the screen on where the browser allows it. A browser stops sharing location once the phone locks
    let lock: { release: () => Promise<void> } | undefined;
    const keepAwake = () => {
      navigator.wakeLock?.request('screen').then(
        (l) => {
          if (stopped) void l.release();
          else lock = l;
        },
        () => {}
      );
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      tick();
      keepAwake(); // the browser drops the lock whenever the tab is hidden
    };
    keepAwake();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release().catch(() => {});
    };
  }, [shiftId]);

  if (!shiftId) return null;
  return (
    <span
      role="status"
      title={problem || 'Your location is recorded until you clock out'}
      className={`badge ${problem ? 'bg-bad-soft text-bad' : 'bg-accent-soft text-accent-ink'}`}
    >
      <FiMapPin size={14} />
      <span className="hidden sm:inline">{problem ? 'Location not working' : 'Location on'}</span>
    </span>
  );
};

export default LocationTracker;
