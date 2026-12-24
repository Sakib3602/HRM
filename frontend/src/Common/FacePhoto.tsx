import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import useAxiosHr from '../URI/useAxiosHr';

/** Face photos need the login token, so a plain image address does not work */
const FacePhoto = ({ id, label, className = '' }: { id: string | null; label: string; className?: string }) => {
  const api = useAxiosHr();
  const { data: blob, isLoading } = useQuery<Blob>({
    queryKey: ['face-photo', id],
    queryFn: async () => (await api.get(`/face/photos/${id}`, { responseType: 'blob' })).data,
    enabled: !!id,
    staleTime: Infinity,
    retry: false,
  });
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address must be revoked with the effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  return (
    <figure className={className}>
      {blob && url ? (
        <img src={url} alt={label} className="aspect-square w-full bg-raised object-cover" />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center bg-raised p-2 text-center text-[13px] text-ink-3">
          {isLoading ? 'Loading' : 'No photo'}
        </div>
      )}
      <figcaption className="mt-1.5 text-[13px] text-ink-3">{label}</figcaption>
    </figure>
  );
};

export default FacePhoto;
