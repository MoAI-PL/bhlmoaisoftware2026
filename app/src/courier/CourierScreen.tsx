import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  encodePacket,
  encodeReceipt,
  formatBytes,
  parseReceipt,
  plural,
  REPORT_CATEGORY_LABEL,
  REPORTS,
  type Receipt,
  type Report,
  type SyncEvent,
} from '@moai/shared';
import { Icon } from '../components/Icon';
import { ackOutbox, peekOutbox, receiveCourierEvents, toWireEvent } from '../db/local';
import { PacketReceiver, type ReceivedPacket } from './PacketReceiver';
import { QrCamera } from './QrCamera';
import { QrImage } from './QrImage';
import { QrSender } from './QrSender';
import './courier.css';

type Mode = 'send' | 'receive';

const RECEIVER_NAME = 'Sztab Praga-Północ';
// Więcej zdarzeń to dłuższa animacja kodów; resztę zabierze następny kurs.
const PACKET_LIMIT = 50;

async function loadCourierEvents(): Promise<SyncEvent[]> {
  const rows = await peekOutbox(PACKET_LIMIT);
  return rows.map((row) => ({ ...toWireEvent(row), channel: 'qr' }));
}

export function CourierScreen() {
  const [mode, setMode] = useState<Mode>('send');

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
        <button className={`btn ${mode === 'send' ? 'btn--primary' : ''}`} aria-pressed={mode === 'send'} onClick={() => setMode('send')}>
          <Icon name="qr-code" />
          Wyślij
        </button>
        <button className={`btn ${mode === 'receive' ? 'btn--primary' : ''}`} aria-pressed={mode === 'receive'} onClick={() => setMode('receive')}>
          <Icon name="send" />
          Odbierz
        </button>
      </div>

      {mode === 'send' ? <SendFlow /> : <ReceiveFlow />}
    </main>
  );
}

/** Kurier: pokazuje paczkę z kolejki wysyłki, a potem skanuje potwierdzenie od odbiorcy. */
function SendFlow() {
  // Paczka to zdjęcie kolejki z chwili otwarcia, żeby kody nie zmieniały się w trakcie skanowania.
  const [events, setEvents] = useState<SyncEvent[] | null>(null);
  useEffect(() => {
    loadCourierEvents().then(setEvents);
  }, []);

  const packet = useMemo(() => (events && events.length > 0 ? encodePacket(events) : null), [events]);
  const [step, setStep] = useState<'show' | 'confirm'>('show');
  const [delivered, setDelivered] = useState<{ receipt: Receipt; at: Date } | null>(null);

  const onCode = useCallback(
    (text: string) => {
      const receipt = parseReceipt(text);
      if (!packet || !events || receipt?.packetId !== packet.id || delivered) return;
      setDelivered({ receipt, at: new Date() });
      // Odbiorca ma je u siebie i sam wyśle dalej, więc u nas nie muszą już czekać.
      ackOutbox(events.map((e) => e.id));
    },
    [packet, events, delivered],
  );

  if (!events) return <p>Sprawdzam kolejkę wysyłki…</p>;

  if (!packet) {
    return (
      <div className="notice" role="status">
        <Icon name="circle-check" />
        <span>Nie ma nic do przeniesienia. Wszystkie zgłoszenia z tego telefonu już dotarły.</span>
      </div>
    );
  }

  if (delivered) {
    const time = delivered.at.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
    return (
      <div className="notice" role="status">
        <Icon name="circle-check" />
        <span>
          Doręczono {plural(delivered.receipt.count, REPORTS)} do: <strong>{delivered.receipt.receiver}</strong>, {time}.
        </span>
      </div>
    );
  }

  if (step === 'confirm') {
    return (
      <div className="stack">
        <QrCamera onCode={onCode} hint="Zeskanuj kod potwierdzenia z telefonu odbiorcy" />
        <button className="btn btn--block" onClick={() => setStep('show')}>
          Pokaż kody jeszcze raz
        </button>
      </div>
    );
  }

  return (
    <div className="stack">
      <QrSender packet={packet} count={events.length} />
      <button className="btn btn--primary btn--block" onClick={() => setStep('confirm')}>
        <Icon name="circle-check" />
        Odbiorca ma dane: zeskanuj potwierdzenie
      </button>
    </div>
  );
}

/** Odbiorca: skanuje paczkę i pokazuje kurierowi kod potwierdzenia. */
function ReceiveFlow() {
  const [packet, setPacket] = useState<ReceivedPacket | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const saving = useRef(false);

  const onReceived = useCallback(async (received: ReceivedPacket) => {
    if (saving.current) return;
    saving.current = true;
    setFresh(await receiveCourierEvents(received.events));
    setPacket(received);
  }, []);

  function scanNext() {
    saving.current = false;
    setPacket(null);
    setFresh(null);
  }

  if (!packet) return <PacketReceiver onReceived={onReceived} />;

  // Potwierdzamy dopiero po zapisie w bazie, więc kurier może bezpiecznie zdjąć je u siebie.
  const receipt = encodeReceipt({ packetId: packet.id, count: packet.events.length, receiver: RECEIVER_NAME });
  const known = packet.events.length - (fresh ?? 0);

  return (
    <div className="stack">
      <div className="notice" role="status">
        <Icon name="circle-check" />
        <span>
          Odebrano {plural(packet.events.length, REPORTS)}, przeniesiono {formatBytes(packet.bytes)}.
          {known > 0 && ` ${known} z nich już mieliśmy.`} Wyślemy je dalej, gdy będzie sieć.
        </span>
      </div>
      <h2>Potwierdzenie dla kuriera</h2>
      <QrImage text={receipt} label="Kod potwierdzenia doręczenia" />
      <p className="muted">Pokaż ten kod kurierowi. Jego telefon oznaczy zgłoszenia jako dostarczone.</p>
      <ul className="stack courier-list">
        {packet.events.map((e) => (
          <ReceivedItem key={e.id} event={e} />
        ))}
      </ul>
      <button className="btn btn--block" onClick={scanNext}>
        Skanuj kolejną paczkę
      </button>
    </div>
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
