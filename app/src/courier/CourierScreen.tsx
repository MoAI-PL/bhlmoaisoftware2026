import { useCallback, useMemo, useState } from 'react';
import { formatBytes, plural, REPORT_CATEGORY_LABEL, REPORTS, type Report, type SyncEvent } from '@moai/shared';
import { Icon } from '../components/Icon';
import { demoEvents } from './demoEvents';
import { QrScanner } from './QrScanner';
import { QrSender } from './QrSender';
import './courier.css';

type Mode = 'send' | 'receive';

// TODO(T30b): stałe id urządzenia z bazy lokalnej
const DEVICE_ID = 'kurier-demo';

export function CourierScreen() {
  const [mode, setMode] = useState<Mode>('send');
  const [received, setReceived] = useState<{ events: SyncEvent[]; bytes: number } | null>(null);
  const outgoing = useMemo(() => demoEvents(DEVICE_ID), []);

  const onReceived = useCallback((events: SyncEvent[], bytes: number) => setReceived({ events, bytes }), []);

  function switchMode(next: Mode) {
    setMode(next);
    setReceived(null);
  }

  return (
    <main className="page stack">
      <header className="row app-header">
        <h1>Kurier QR</h1>
        <a className="btn" href="#">
          Wróć
        </a>
      </header>
      <p className="muted">Przenoszenie zgłoszeń między telefonami bez internetu i bez zasięgu.</p>

      <div className="row" role="group" aria-label="Tryb">
        <button className={`btn ${mode === 'send' ? 'btn--primary' : ''}`} aria-pressed={mode === 'send'} onClick={() => switchMode('send')}>
          <Icon name="qr-code" />
          Wyślij
        </button>
        <button className={`btn ${mode === 'receive' ? 'btn--primary' : ''}`} aria-pressed={mode === 'receive'} onClick={() => switchMode('receive')}>
          <Icon name="send" />
          Odbierz
        </button>
      </div>

      {mode === 'send' && <QrSender events={outgoing} />}

      {mode === 'receive' && !received && <QrScanner onReceived={onReceived} />}

      {mode === 'receive' && received && (
        <div className="stack">
          <div className="notice" role="status">
            <Icon name="circle-check" />
            <span>
              Odebrano {plural(received.events.length, REPORTS)}, przeniesiono {formatBytes(received.bytes)}.
            </span>
          </div>
          <ul className="stack courier-list">
            {received.events.map((e) => (
              <ReceivedItem key={e.id} event={e} />
            ))}
          </ul>
          <button className="btn btn--block" onClick={() => setReceived(null)}>
            Skanuj kolejną paczkę
          </button>
        </div>
      )}
    </main>
  );
}

function ReceivedItem({ event }: { event: SyncEvent }) {
  const report = event.fields as Partial<Report>;
  const label = report.category ? REPORT_CATEGORY_LABEL[report.category] : null;
  return (
    <li className="card row" data-severity={label?.severity}>
      {label && <Icon name={label.icon} />}
      <span>
        <strong>{label?.label ?? event.entity}</strong>
        {report.people ? `, ${report.people} os.` : ''}
        <br />
        <span className="muted">{report.note}</span>
      </span>
    </li>
  );
}
