export interface Place {
  lat: number;
  lng: number;
  accuracy: number;
}
export type ShiftStatus = 'verified' | 'review' | 'approved' | 'rejected';
export interface Shift {
  _id: string;
  open: boolean;
  clockInAt: string;
  clockInPlace: Place;
  clockOutAt: string | null;
  autoClosed: boolean;
  status: ShiftStatus;
  faceScore: number | null;
  reviewReason: string;
}

export const shiftStatus: Record<ShiftStatus, { label: string; badge: string }> = {
  verified: { label: 'Face matched', badge: 'bg-ok-soft text-ok' },
  review: { label: 'Needs review', badge: 'bg-bad-soft text-bad' },
  approved: { label: 'Approved by HR', badge: 'bg-ok-soft text-ok' },
  rejected: { label: 'Rejected by HR', badge: 'bg-bad-soft text-bad' },
};

export const clockTime = (d: string | Date) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const duration = (from: string | Date, to: string | Date) => {
  const minutes = Math.max(0, Math.floor((new Date(to).getTime() - new Date(from).getTime()) / 60_000));
  const h = Math.floor(minutes / 60);
  return h ? `${h} h ${minutes % 60} min` : `${minutes} min`;
};

export const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? (err instanceof Error && !('response' in err) ? err.message : fallback);

export const getPlace = () =>
  new Promise<Place>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This browser cannot share a location'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? 'Location is blocked. Allow it for this site in your browser settings, then try again'
              : 'Could not find your location. Move near a window or outside, then try again'
          )
        ),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 10_000 }
    );
  });
