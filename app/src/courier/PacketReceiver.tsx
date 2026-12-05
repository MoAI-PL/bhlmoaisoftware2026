import { useCallback, useRef, useState } from 'react';
import { FrameCollector, type CollectorState, type SyncEvent } from '@moai/shared';
import { QrCamera } from './QrCamera';

export interface ReceivedPacket {
  id: string;
  events: SyncEvent[];
  bytes: number;
}

interface Props {
  onReceived: (packet: ReceivedPacket) => void;
}

/** Skanuje serię kodów paczki, aż złoży całość. */
export function PacketReceiver({ onReceived }: Props) {
  const collector = useRef(new FrameCollector());
  const [progress, setProgress] = useState<CollectorState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onCode = useCallback(
    (text: string) => {
      const c = collector.current;
      if (!c.add(text)) return;
      setProgress(c.state);
      if (!c.done) return;
      try {
        onReceived(c.result());
      } catch {
        collector.current = new FrameCollector();
        setProgress(null);
        setError('Kody są uszkodzone. Poproś o pokazanie ich jeszcze raz.');
      }
    },
    [onReceived],
  );

  const hint = progress
    ? `Odebrano ${progress.received} z ${progress.total} kodów`
    : 'Skieruj aparat na kody na drugim telefonie';

  return (
    <div className="stack">
      <QrCamera onCode={onCode} hint={hint} />
      {progress && <progress className="courier-progress" max={progress.total} value={progress.received} />}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
