import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function qrDataUrl(text: string) {
  return QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 4, width: 640 });
}

/** Pojedynczy kod QR, np. potwierdzenie doręczenia. */
export function QrImage({ text, label }: { text: string; label: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    qrDataUrl(text).then((url) => {
      if (!cancelled) setSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [text]);

  return src ? <img className="courier-qr" src={src} alt={label} /> : null;
}
