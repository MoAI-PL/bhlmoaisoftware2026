// /#db — test offline: tryb samolotowy → dodaj zgłoszenie → przeładuj → dane i outbox zostają.
// Test sync (T13): /#db w zwykłym oknie i w incognito (osobne bazy), zgłoszenie z jednego pojawia się w drugim.
import type { Report } from '@moai/shared';
import { useEntities, useOutboxCount } from './db/hooks';
import { clearLocalData, createEntity, getDeviceId } from './db/local';
import { syncNow } from './sync/autoSync';
import { useSyncStatus, type SyncPhase } from './sync/status';

const PHASE_LABEL: Record<SyncPhase, string> = {
  idle: 'zsynchronizowano',
  syncing: 'synchronizuję…',
  offline: 'brak sieci',
  error: 'błąd, ponowię za chwilę',
};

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
  const sync = useSyncStatus();

  return (
    <main className="page stack">
      <h1>Lokalna baza</h1>
      <p>
        Zgłoszenia w telefonie: <strong>{reports?.length ?? '…'}</strong> · czeka na wysłanie:{' '}
        <strong>{outbox}</strong>
      </p>
      <p>
        Sync: <strong>{PHASE_LABEL[sync.phase]}</strong>
        {sync.lastSyncAt && <> · ostatnio {new Date(sync.lastSyncAt).toLocaleTimeString('pl-PL')}</>} · wysłano{' '}
        {sync.bytesSent} B, odebrano {sync.bytesReceived} B
      </p>
      <button className="btn btn--block" onClick={syncNow}>
        Synchronizuj teraz
      </button>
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
