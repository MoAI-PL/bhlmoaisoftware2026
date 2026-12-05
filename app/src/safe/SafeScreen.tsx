// „Jestem bezpieczny”: sztab od razu wie, kogo nie trzeba szukać.
// Meldunek idzie tą samą drogą co zgłoszenia, więc dotrze też kurierem.
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MESSAGES, type GeoPoint, type Id } from '@moai/shared';
import { Icon } from '../components/Icon';
import { db } from '../db/db';
import { useEntity } from '../db/hooks';
import { createEntity, getDeviceId } from '../db/local';
import { LocationPicker } from '../report/LocationPicker';
import { GpsButton } from '../report/ReportScreen';
import '../report/report.css';

export function SafeScreen() {
  // getDeviceId może zapisać nowe id, a w useLiveQuery zapisy są zabronione
  const [deviceId, setDeviceId] = useState<Id | null>(null);
  useEffect(() => {
    getDeviceId().then(setDeviceId);
  }, []);
  const last = useEntity('checkin', deviceId);
  const [people, setPeople] = useState(1);
  const [location, setLocation] = useState<GeoPoint | null>(null);
  const [sentEventId, setSentEventId] = useState<Id | null>(null);

  if (sentEventId) return <SentSafe eventId={sentEventId} />;

  async function send() {
    const id = await getDeviceId();
    const event = await createEntity('checkin', {
      id,
      location,
      people,
      createdAt: Date.now(),
      channel: 'online',
    });
    setSentEventId(event.id);
  }

  return (
    <main className="page stack">
      <header className="row app-header">
        <h1>Jestem bezpieczny</h1>
        <a className="btn" href="#">
          Wróć
        </a>
      </header>
      <p className="muted">Daj znać sztabowi, że nic Ci nie jest. Dzięki temu ratownicy szukają tam, gdzie ktoś naprawdę potrzebuje pomocy.</p>
      {last && (
        <p className="notice" role="status">
          <Icon name="circle-check" />
          Ostatni meldunek: {new Date(last.createdAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}. Możesz wysłać nowy.
        </p>
      )}

      <div className="row">
        <span>Ile osób jest bezpiecznych (razem z Tobą):</span>
        <button type="button" className="btn" aria-label="Mniej osób" onClick={() => setPeople((n) => Math.max(1, n - 1))}>
          −
        </button>
        <strong aria-live="polite">{people}</strong>
        <button type="button" className="btn" aria-label="Więcej osób" onClick={() => setPeople((n) => n + 1)}>
          +
        </button>
      </div>

      <section className="stack" aria-labelledby="safe-place">
        <h2 id="safe-place">Gdzie jesteś? (nieobowiązkowe)</h2>
        <GpsButton onFound={setLocation} />
        <LocationPicker value={location} onChange={setLocation} />
      </section>

      <button type="button" className="btn btn--primary btn--block" onClick={send}>
        <Icon name="circle-check" />
        Wyślij: jestem bezpieczny
      </button>
    </main>
  );
}

function SentSafe({ eventId }: { eventId: Id }) {
  const waiting = useLiveQuery(() => db.outbox.where('id').equals(eventId).count(), [eventId], 1) > 0;

  return (
    <main className="page stack">
      <h1>Dziękujemy</h1>
      <p className="notice" role="status" aria-live="polite">
        <Icon name={waiting ? 'clock' : 'circle-check'} />
        {waiting ? MESSAGES.savedOffline : 'Sztab wie, że jesteś bezpieczny.'}
      </p>
      {waiting && (
        <a className="btn btn--block" href="#kurier">
          <Icon name="qr-code" />
          Przekaż kurierem przez kody QR
        </a>
      )}
      <a className="btn btn--primary btn--block" href="#">
        Wróć do mapy
      </a>
    </main>
  );
}
