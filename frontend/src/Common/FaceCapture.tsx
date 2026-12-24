import { useEffect, useRef, useState } from 'react';
import { FiCheck, FiX } from 'react-icons/fi';

export type FaceStep = 'left' | 'right' | 'up';

const say: Record<'front' | FaceStep, string> = {
  front: 'Look straight at the camera',
  left: 'Turn your head to your left',
  right: 'Turn your head to your right',
  up: 'Lift your chin and look up',
};

// A little stricter than the server (14 and 9 degrees), so a photo taken here also passes there
const TURN = 18;
const LOOK_UP = 12;
const HOLD_MS = 400;

const degrees = (radians: number) => (radians * 180) / Math.PI;

// Only finds the face and its angle. Whose face it is, is decided on the server
const loadHuman = async () => {
  const { Human } = await import('@vladmandic/human');
  const human = new Human({
    backend: 'humangl',
    modelBasePath: '/models/',
    debug: false,
    filter: { enabled: false },
    gesture: { enabled: false },
    body: { enabled: false },
    hand: { enabled: false },
    object: { enabled: false },
    segmentation: { enabled: false },
    face: {
      enabled: true,
      detector: { rotation: true, maxDetected: 2 },
      mesh: { enabled: true },
      iris: { enabled: false },
      emotion: { enabled: false },
      description: { enabled: false },
      antispoof: { enabled: false },
      liveness: { enabled: false },
    },
  });
  await human.load();
  return human;
};

const cameraError = (err: unknown) => {
  const name = err instanceof DOMException ? err.name : '';
  if (!navigator.mediaDevices) return 'The camera only works on a secure (https) address';
  if (name === 'NotAllowedError') return 'The camera is blocked. Allow it for this site in your browser settings, then try again';
  if (name === 'NotFoundError') return 'No camera found on this device';
  if (name === 'NotReadableError') return 'Another app is using the camera. Close it, then try again';
  return 'Could not start the face check. Check your internet, then try again';
};

const FaceCapture = ({ steps, onDone, onCancel }: { steps: FaceStep[]; onDone: (photos: Blob[]) => void; onCancel: () => void }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const doneRef = useRef(onDone);
  const [step, setStep] = useState(0);
  const [hint, setHint] = useState('Starting the camera');
  const [error, setError] = useState('');
  const order = ['front' as const, ...steps];

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  const stepKey = steps.join();
  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    const poses: ('front' | FaceStep)[] = ['front', ...(stepKey.split(',') as FaceStep[])];

    const takePhoto = (video: HTMLVideoElement) => {
      const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
      return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No photo'))), 'image/jpeg', 0.9)
      );
    };

    const run = async () => {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      setHint('Getting ready');
      const human = await loadHuman();

      const photos: Blob[] = [];
      let front = { yaw: 0, pitch: 0 };
      let since = 0;
      while (!stopped && photos.length < poses.length) {
        const { face: faces } = await human.detect(video);
        const pose = poses[photos.length];
        const face = faces[0];
        const angle = face?.rotation?.angle;
        let problem = '';
        let ready = false;
        if (!face || !angle) problem = 'Put your face inside the frame';
        else if (faces[1] && faces[1].size[0] > face.size[0] * 0.6) problem = 'Only one person can be in the photo';
        else if (face.size[0] / video.videoWidth < 0.18) problem = 'Move closer';
        else {
          const yaw = degrees(angle.yaw);
          const pitch = degrees(angle.pitch);
          if (pose === 'front') ready = Math.abs(yaw) < 9 && Math.abs(pitch) < 15;
          else if (pose === 'left') ready = yaw - front.yaw < -TURN;
          else if (pose === 'right') ready = yaw - front.yaw > TURN;
          else ready = pitch - front.pitch < -LOOK_UP;
          if (ready && pose === 'front') front = { yaw, pitch };
        }
        setHint(problem || say[pose]);

        if (!ready) since = 0;
        else if (!since) since = performance.now();
        else if (performance.now() - since >= HOLD_MS) {
          photos.push(await takePhoto(video));
          since = 0;
          setStep(photos.length);
        }
        await new Promise((r) => setTimeout(r, 60));
      }
      if (!stopped) doneRef.current(photos);
    };

    run()
      .catch((err) => !stopped && setError(cameraError(err)))
      .finally(() => stream?.getTracks().forEach((t) => t.stop()));
    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [stepKey]);

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <h2 className="text-base font-medium text-ink">Face check</h2>
        <button type="button" onClick={onCancel} aria-label="Cancel" className="icon-btn -my-1 -mr-2">
          <FiX size={18} />
        </button>
      </div>
      {error ? (
        <div className="px-6 py-10 text-center">
          <p role="alert" className="text-ink">
            {error}
          </p>
          <button type="button" onClick={onCancel} className="btn btn-secondary mt-4">
            Go back
          </button>
        </div>
      ) : (
        <>
          <div className="relative aspect-[4/3] max-h-[60dvh] w-full bg-black">
            {/* mirrored on screen only, so it feels like a mirror */}
            <video ref={videoRef} muted playsInline className="size-full -scale-x-100 object-contain" />
            <div aria-hidden className="pointer-events-none absolute inset-y-[8%] left-1/2 aspect-[3/4] -translate-x-1/2 border-2 border-white/70" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
            <p role="status" className="text-lg font-medium text-ink">
              {step >= order.length ? 'Done' : hint}
            </p>
            <ol className="flex gap-1" aria-label={`Photo ${Math.min(step + 1, order.length)} of ${order.length}`}>
              {order.map((pose, i) => (
                <li
                  key={pose}
                  className={`flex size-8 items-center justify-center font-mono text-[13px] ${
                    i < step ? 'bg-accent text-on-accent' : i === step ? 'border border-accent text-ink' : 'border border-line-strong text-ink-3'
                  }`}
                >
                  {i < step ? <FiCheck size={16} /> : i + 1}
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </div>
  );
};

export default FaceCapture;
