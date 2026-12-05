import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

// Co ile ms analizujemy klatkę z kamery. Częściej nie ma sensu, a zjada baterię.
const SCAN_MS = 120;

interface Props {
  /** Wywoływane dla każdego odczytanego kodu (także powtórzonego). */
  onCode: (text: string) => void;
  hint: string;
}

/** Podgląd tylnego aparatu, który czyta kody QR. Aparat wyłącza się po zamknięciu widoku. */
export function QrCamera({ onCode, hint }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [denied, setDenied] = useState(false);

  // onCode trzymamy w refie, żeby zmiana funkcji nie restartowała aparatu.
  const handler = useRef(onCode);
  useEffect(() => {
    handler.current = onCode;
  }, [onCode]);

  useEffect(() => {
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
      if (code) handler.current(code.data);
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        video.current!.srcObject = s;
        timer = window.setInterval(scan, SCAN_MS);
      })
      .catch(() => setDenied(true));

    return () => {
      stopped = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (denied) {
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
        {hint}
      </p>
    </div>
  );
}
