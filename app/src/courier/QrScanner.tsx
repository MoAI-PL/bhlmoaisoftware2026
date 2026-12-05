import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { FrameCollector, type CollectorState, type SyncEvent } from '@moai/shared';

// Co ile ms analizujemy klatkę z kamery. Częściej nie ma sensu, a zjada baterię.
const SCAN_MS = 120;

interface Props {
  onReceived: (events: SyncEvent[], bytes: number) => void;
}

type CameraState = 'starting' | 'on' | 'denied';

export function QrScanner({ onReceived }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<CameraState>('starting');
  const [progress, setProgress] = useState<CollectorState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const collector = new FrameCollector();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    let stopped = false;

    function scan() {
      const v = video.current;
      if (!v || v.readyState < v.HAVE_ENOUGH_DATA) return;
      canvas.width = v.videoWidth;
      canvas.height = v.videoHeight;
      ctx.drawImage(v, 0, 0);
      const code = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, {
        inversionAttempts: 'dontInvert',
      });
      if (!code || !collector.add(code.data)) return;

      setProgress(collector.state);
      if (collector.done) {
        try {
          const { events, bytes } = collector.result();
          stop();
          onReceived(events, bytes);
        } catch {
          setError('Kody są uszkodzone. Poproś o pokazanie ich jeszcze raz.');
        }
      }
    }

    function stop() {
      stopped = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        video.current!.srcObject = s;
        setCamera('on');
        timer = window.setInterval(scan, SCAN_MS);
      })
      .catch(() => setCamera('denied'));

    return stop;
  }, [onReceived]);

  if (camera === 'denied') {
    return (
      <p className="notice" role="alert">
        Brak dostępu do aparatu. Zezwól na aparat w ustawieniach przeglądarki i spróbuj ponownie.
      </p>
    );
  }

  return (
    <div className="stack">
      <video ref={video} className="courier-video" playsInline muted autoPlay />
      <p className="courier-counter" role="status">
        {progress
          ? `Odebrano ${progress.received} z ${progress.total} kodów`
          : camera === 'starting'
            ? 'Włączam aparat…'
            : 'Skieruj aparat na kody na drugim telefonie'}
      </p>
      {progress && (
        <progress className="courier-progress" max={progress.total} value={progress.received} />
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
