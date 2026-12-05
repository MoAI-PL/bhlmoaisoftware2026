// Zgłoszenie w 3 dotknięciach: kategoria → miejsce → wyślij.
// Zapis idzie do bazy lokalnej i outboxa, więc działa też w trybie samolotowym.
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  REPORT_CATEGORY_LABEL,
  REPORT_CATEGORY_ORDER,
  MESSAGES,
  REPORT_NOTE_MAX,
  type GeoPoint,
  type Id,
  type Report,
  type ReportCategory,
} from '@moai/shared';
import { Icon } from '../components/Icon';
import { db } from '../db/db';
import { createEntity, getDeviceId } from '../db/local';
import { LocationPicker } from './LocationPicker';
import './report.css';

type GpsState = 'idle' | 'searching' | 'failed';

export function ReportScreen() {
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [location, setLocation] = useState<GeoPoint | null>(null);
  const [people, setPeople] = useState(1);
  const [vulnerable, setVulnerable] = useState(false);
  const [note, setNote] = useState('');
  const [sentEventId, setSentEventId] = useState<Id | null>(null);

  if (sentEventId) return <SentScreen eventId={sentEventId} />;

  async function send() {
    if (!category || !location) return;
    const report: Report = {
      id: crypto.randomUUID(),
      category,
      location,
      people,
      vulnerable,
      note: note.trim(),
      reporterId: await getDeviceId(),
      createdAt: Date.now(),
      channel: 'online',
      incidentId: null,
    };
    const event = await createEntity('report', report);
    setSentEventId(event.id);
  }

  return (
    <main className="page stack">
      <header className="row app-header">
        <h1>Zgłoś</h1>
        <a className="btn" href="#">
          Wróć
        </a>
      </header>

      {!category ? (
        <section className="stack" aria-labelledby="step-category">
          <h2 id="step-category">Co się dzieje?</h2>
          <div className="tile-grid">
            {REPORT_CATEGORY_ORDER.map((c) => (
              <button key={c} type="button" className="tile" data-severity={REPORT_CATEGORY_LABEL[c].severity} onClick={() => setCategory(c)}>
                <Icon name={REPORT_CATEGORY_LABEL[c].icon} />
                {REPORT_CATEGORY_LABEL[c].label}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          <button type="button" className="btn btn--block report-chosen" data-severity={REPORT_CATEGORY_LABEL[category].severity} onClick={() => setCategory(null)}>
            <Icon name={REPORT_CATEGORY_LABEL[category].icon} />
            {REPORT_CATEGORY_LABEL[category].label}
            <span className="report-chosen__change">zmień</span>
          </button>

          <section className="stack" aria-labelledby="step-place">
            <h2 id="step-place">Gdzie?</h2>
            <GpsButton onFound={setLocation} />
            <LocationPicker value={location} onChange={setLocation} />
            <p className="muted">{location ? 'Miejsce zaznaczone. Możesz je poprawić dotknięciem mapy.' : 'Albo dotknij mapy w miejscu zdarzenia.'}</p>
          </section>

          <details className="card report-details">
            <summary>Szczegóły (nieobowiązkowe)</summary>
            <div className="stack">
              <div className="row">
                <span>Ile osób:</span>
                <button type="button" className="btn" aria-label="Mniej osób" onClick={() => setPeople((n) => Math.max(1, n - 1))}>
                  −
                </button>
                <strong aria-live="polite">{people}</strong>
                <button type="button" className="btn" aria-label="Więcej osób" onClick={() => setPeople((n) => n + 1)}>
                  +
                </button>
              </div>
              <label className="row">
                <input type="checkbox" className="report-check" checked={vulnerable} onChange={(e) => setVulnerable(e.target.checked)} />
                Jest osoba starsza, dziecko albo chora
              </label>
              <label className="stack">
                Krótki opis
                <textarea
                  className="report-note"
                  maxLength={REPORT_NOTE_MAX}
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <span className="muted">
                  {note.length}/{REPORT_NOTE_MAX} znaków (musi zmieścić się w SMS)
                </span>
              </label>
            </div>
          </details>

          <button type="button" className="btn btn--sos btn--block" disabled={!location} onClick={send}>
            <Icon name="send" />
            Wyślij zgłoszenie
          </button>
        </>
      )}
    </main>
  );
}

// GPS działa bez internetu, ale na laptopie albo w budynku może go nie być, dlatego zostaje mapa.
export function GpsButton({ onFound }: { onFound: (p: GeoPoint) => void }) {
  const [state, setState] = useState<GpsState>('idle');

  function locate() {
    if (!('geolocation' in navigator)) {
      setState('failed');
      return;
    }
    setState('searching');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onFound({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setState('idle');
      },
      () => setState('failed'),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  return (
    <>
      <button type="button" className="btn btn--primary btn--block" onClick={locate} disabled={state === 'searching'}>
        <Icon name="map-pin" />
        {state === 'searching' ? 'Szukam Twojej pozycji…' : 'Jestem na miejscu (GPS)'}
      </button>
      {state === 'failed' && (
        <p className="notice" role="alert">
          <Icon name="triangle-alert" />
          Nie udało się ustalić pozycji. Dotknij mapy w miejscu zdarzenia.
        </p>
      )}
    </>
  );
}

// Po wysłaniu: zgłoszenie jest w telefonie od razu, a do sztabu trafia, gdy jest sieć.
function SentScreen({ eventId }: { eventId: Id }) {
  const waiting = useLiveQuery(() => db.outbox.where('id').equals(eventId).count(), [eventId], 1) > 0;

  return (
    <main className="page stack">
      <h1>Zgłoszenie przyjęte</h1>
      <p className="notice" role="status" aria-live="polite">
        <Icon name={waiting ? 'clock' : 'circle-check'} />
        {waiting ? MESSAGES.savedOffline : MESSAGES.sent}
      </p>
      {waiting && (
        <a className="btn btn--block" href="#kurier">
          <Icon name="qr-code" />
          Przekaż kurierem przez kody QR
        </a>
      )}
      <a className="btn btn--primary btn--block" href="#moje">
        Śledź status zgłoszenia
      </a>
      <a className="btn btn--block" href="#">
        Wróć do mapy
      </a>
    </main>
  );
}
