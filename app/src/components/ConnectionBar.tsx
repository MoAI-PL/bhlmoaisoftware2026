// Pasek łączności na górze każdego ekranu: stan sieci, kolejka, ostatni sync, bajty.
// Stan zawsze jako ikona + tekst + kolor, nie sam kolor.
import { useEffect, useState } from 'react';
import { CONN_LABEL, formatBytes, MESSAGES, type ConnState } from '@moai/shared';
import { useOutboxCount } from '../db/hooks';
import { syncNow } from '../sync/autoSync';
import { useSyncStatus, type SyncPhase } from '../sync/status';
import { Icon } from './Icon';

function barState(phase: SyncPhase, queued: number): ConnState {
  if (phase === 'offline' || phase === 'error') return 'offline';
  // samo pobieranie co 15 s nie zmienia koloru paska, żeby nie mrugał
  return phase === 'syncing' && queued > 0 ? 'syncing' : 'online';
}

export function ConnectionBar() {
  const status = useSyncStatus();
  const queued = useOutboxCount();
  const now = useNow(10_000);

  const state = barState(status.phase, queued);
  const label = status.phase === 'error' ? 'Serwer nie odpowiada. Zmiany czekają w telefonie' : CONN_LABEL[state].label;
  const transferred = status.bytesSent + status.bytesReceived;

  return (
    <div className={`conn-bar conn-bar--${state}`} role="status" aria-live="polite">
      <span className="row">
        <Icon name={CONN_LABEL[state].icon} />
        {label}
      </span>
      {queued > 0 && <span className="conn-bar__detail">{MESSAGES.queued(queued)}</span>}
      {status.lastSyncAt && <span className="conn-bar__detail">Sync {ago(status.lastSyncAt, now)}</span>}
      {transferred > 0 && (
        <span className="conn-bar__detail">
          ↑ {formatBytes(status.bytesSent)} ↓ {formatBytes(status.bytesReceived)}
          {status.jsonBytes > transferred && <> zamiast {formatBytes(status.jsonBytes)}</>}
        </span>
      )}
      {status.phase === 'error' && (
        <button type="button" className="btn conn-bar__retry" onClick={syncNow}>
          Spróbuj teraz
        </button>
      )}
    </div>
  );
}

function ago(at: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 30) return 'przed chwilą';
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min temu` : new Date(at).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
}

function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
