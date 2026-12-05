// Kiedy synchronizować:
// - zaraz po starcie i po powrocie sieci (zdarzenie `online`),
// - chwilę po każdej lokalnej zmianie (nowe zdarzenie w outboxie),
// - co SYNC_INTERVAL_MS, żeby dostawać cudze zmiany.
// Po błędzie czekamy coraz dłużej (backoff), żeby nie męczyć baterii i słabego łącza.
import { liveQuery } from 'dexie';
import { db } from '../db/db';
import { runSync } from './client';
import { getSyncStatus, updateSyncStatus } from './status';

const SYNC_INTERVAL_MS = 15_000;
const CHANGE_DEBOUNCE_MS = 500;
const BACKOFF_START_MS = 2_000;
const BACKOFF_MAX_MS = 60_000;

let started = false;
let running = false;
// zmiana przyszła w trakcie synchronizacji → po niej od razu kolejna runda
let pendingAgain = false;
let failures = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

export function startAutoSync(): void {
  if (started) return;
  started = true;

  window.addEventListener('online', () => {
    failures = 0;
    scheduleSync(0);
  });
  window.addEventListener('offline', () => updateSyncStatus({ phase: 'offline', retryAt: null }));

  // Nowa zmiana w outboxie → wyślij od razu, chyba że czekamy na backoff po błędzie.
  liveQuery(() => db.outbox.count()).subscribe((count) => {
    if (count > 0 && failures === 0) scheduleSync(CHANGE_DEBOUNCE_MS);
  });

  scheduleSync(0);
}

/** Ręczne „synchronizuj teraz” (np. przycisk w pasku stanu). */
export function syncNow(): void {
  failures = 0;
  scheduleSync(0);
}

function scheduleSync(delay: number): void {
  clearTimeout(timer);
  timer = setTimeout(syncCycle, delay);
}

async function syncCycle(): Promise<void> {
  if (running) {
    pendingAgain = true;
    return;
  }
  if (!navigator.onLine) {
    updateSyncStatus({ phase: 'offline', retryAt: null });
    return; // wrócimy po zdarzeniu `online`
  }

  running = true;
  updateSyncStatus({ phase: 'syncing' });
  try {
    await runSync();
    failures = 0;
    updateSyncStatus({ phase: 'idle', lastSyncAt: Date.now(), lastError: null, retryAt: null });
    scheduleSync(pendingAgain ? 0 : SYNC_INTERVAL_MS);
  } catch (err) {
    failures += 1;
    const delay = backoffDelay(failures);
    updateSyncStatus({
      phase: navigator.onLine ? 'error' : 'offline',
      lastError: err instanceof Error ? err.message : String(err),
      retryAt: Date.now() + delay,
    });
    scheduleSync(delay);
  } finally {
    running = false;
    pendingAgain = false;
  }
}

/** 2 s, 4 s, 8 s… do 60 s, z losowym rozrzutem, żeby telefony nie uderzały naraz po powrocie sieci. */
export function backoffDelay(failures: number): number {
  const base = Math.min(BACKOFF_START_MS * 2 ** (failures - 1), BACKOFF_MAX_MS);
  return Math.round(base * (0.75 + Math.random() * 0.5));
}

// do debugowania w konsoli przeglądarki
if (import.meta.env.DEV) Object.assign(window, { syncNow, getSyncStatus });
