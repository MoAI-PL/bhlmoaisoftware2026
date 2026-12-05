// /#db — test offline: tryb samolotowy → dodaj zgłoszenie → przeładuj → dane i outbox zostają
import type { Report } from '@moai/shared';
import { useEntities, useOutboxCount } from './db/hooks';
import { clearLocalData, createEntity, getDeviceId } from './db/local';

async function addTestReport() {
  const report: Report = {
    id: crypto.randomUUID(),
    category: 'water',
    location: { lat: 52.2547, lng: 21.0352 }, // Praga-Północ
    people: 12,
    vulnerable: true,
    note: 'Brak wody, starsza osoba',
    reporterId: await getDeviceId(),
    createdAt: Date.now(),
    channel: 'online',
    incidentId: null,
  };
  await createEntity('report', report);
}

export function DbPreview() {
  const reports = useEntities('report');
  const outbox = useOutboxCount();

  return (
    <main className="page stack">
      <h1>Lokalna baza</h1>
      <p>
        Zgłoszenia w telefonie: <strong>{reports?.length ?? '…'}</strong> · czeka na wysłanie:{' '}
        <strong>{outbox}</strong>
      </p>
      <button className="btn btn--primary btn--block" onClick={addTestReport}>
        Dodaj zgłoszenie testowe
      </button>
      <button className="btn btn--block" onClick={clearLocalData}>
        Wyczyść lokalną bazę
      </button>
      <ul className="stack">
        {reports?.map((r) => (
          <li key={r.id} className="card">
            {r.category} · {r.people} os. · {new Date(r.createdAt).toLocaleTimeString('pl-PL')}
          </li>
        ))}
      </ul>
    </main>
  );
}
