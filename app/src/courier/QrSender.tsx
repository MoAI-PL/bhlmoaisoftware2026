import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { encodePacket, formatBytes, plural, REPORTS, type SyncEvent } from '@moai/shared';

// Kody zmieniają się co 300 ms; skaner na drugim telefonie łapie je w dowolnej kolejności.
const FRAME_MS = 300;

interface Props {
  events: SyncEvent[];
}

export function QrSender({ events }: Props) {
  const packet = useMemo(() => encodePacket(events), [events]);
  const [images, setImages] = useState<string[]>([]);
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      packet.frames.map((text) => QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 4, width: 640 })),
    ).then((urls) => {
      if (!cancelled) setImages(urls);
    });
    return () => {
      cancelled = true;
    };
  }, [packet]);

  useEffect(() => {
    if (images.length < 2) return;
    const timer = setInterval(() => setFrame((f) => (f + 1) % images.length), FRAME_MS);
    return () => clearInterval(timer);
  }, [images]);

  if (images.length === 0) return <p>Przygotowuję kody…</p>;

  return (
    <div className="stack courier-sender">
      <img className="courier-qr" src={images[frame]} alt={`Kod ${frame + 1} z ${images.length}`} />
      <p className="courier-counter">
        Kod {frame + 1} / {images.length}
      </p>
      <p>
        <strong>{plural(events.length, REPORTS)}</strong> w {plural(images.length, ['kodzie', 'kodach', 'kodach'])}:{' '}
        <strong>{formatBytes(packet.bytes)}</strong>{' '}
        <span className="muted">(bez kompresji {formatBytes(packet.jsonBytes)})</span>
      </p>
      <p className="muted">Trzymaj ekran przed aparatem drugiego telefonu, aż pokaże „Odebrano”.</p>
    </div>
  );
}
