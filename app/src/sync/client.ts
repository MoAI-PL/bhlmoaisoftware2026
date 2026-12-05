// Jeden cykl synchronizacji z serwerem: najpierw push outboxa, potem pull delt
// od kursora (docs/data-model.md §5). Każdy krok jest bezpieczny do powtórzenia:
// serwer ignoruje znane id zdarzeń, a my ignorujemy zdarzenia już widziane.
import type { DemoResetResponse, PullResponse, PushRequest, PushResponse } from '@moai/shared';
import { apiUrl } from '../api';
import {
  ackOutbox,
  applyRemoteEvents,
  clearLocalData,
  getDeviceId,
  getServerDbId,
  getSyncCursor,
  markOutboxAttempt,
  peekOutbox,
  queueLocalSnapshot,
  setServerDbId,
  setSyncCursor,
  toWireEvent,
} from '../db/local';
import { addTransferredBytes } from './status';

const PUSH_BATCH = 100;
const PULL_LIMIT = 200;
// Darmowy Render budzi się do minuty, ale na słabym łączu nie chcemy wisieć dłużej.
const REQUEST_TIMEOUT_MS = 15_000;

export interface SyncResult {
  pushed: number;
  pulled: number;
}

export async function runSync(): Promise<SyncResult> {
  let pushed = await pushOutbox();
  const pulled = await pullChanges();
  // po utracie bazy serwera pull dokłada do outboxa stan telefonu, wysyłamy go od razu
  pushed += await pushOutbox();
  return { pushed, pulled };
}

async function pushOutbox(): Promise<number> {
  const deviceId = await getDeviceId();
  let pushed = 0;

  for (;;) {
    const batch = await peekOutbox(PUSH_BATCH);
    if (batch.length === 0) return pushed;

    const events = batch.map(toWireEvent);
    const ids = events.map((e) => e.id);

    let res: PushResponse;
    try {
      res = await request<PushResponse>('/sync/push', {
        method: 'POST',
        body: JSON.stringify({ deviceId, events } satisfies PushRequest),
      });
    } catch (err) {
      await markOutboxAttempt(ids);
      throw err;
    }

    // Odrzucone przez walidację też zdejmujemy, bo inaczej blokowałyby kolejkę na zawsze.
    if (res.rejected.length > 0) console.warn('Serwer odrzucił zdarzenia', res.rejected);
    await ackOutbox([...res.accepted, ...res.rejected.map((r) => r.id)]);
    pushed += res.accepted.length;
  }
}

async function pullChanges(): Promise<number> {
  let cursor = await getSyncCursor();
  let pulled = 0;

  for (;;) {
    const res = await request<PullResponse>(`/sync/pull?since=${cursor}&limit=${PULL_LIMIT}`);
    if (await adoptServerDb(res, cursor)) {
      cursor = 0;
      continue;
    }
    pulled += await applyRemoteEvents(res.events);
    // kursor zapisujemy dopiero po zastosowaniu zdarzeń, więc przerwany pull niczego nie gubi
    cursor = res.cursor;
    await setSyncCursor(cursor);
    if (!res.hasMore) return pulled;
  }
}

/**
 * Serwer z nową bazą numeruje zdarzenia od zera, więc stary kursor pokazywałby w pustkę.
 * Po „Reset demo” czyścimy też telefon, a po zwykłej utracie bazy (uśpiony Render)
 * odsyłamy serwerowi wszystko, co wiemy. Zwraca true, gdy trzeba pobierać od nowa.
 */
async function adoptServerDb(res: PullResponse, cursor: number): Promise<boolean> {
  const known = await getServerDbId();
  if (known === res.dbId) return false;

  const firstContact = known === null && cursor === 0;
  if (!firstContact) {
    if (res.resetAt !== null) await clearLocalData();
    else await queueLocalSnapshot();
  }
  await setServerDbId(res.dbId);
  await setSyncCursor(0);
  return !firstContact;
}

/**
 * Przycisk „Reset demo”: serwer wgrywa scenariusz od nowa, telefon czyści swoją bazę.
 * dbId celowo zostaje puste: jeśli trwający właśnie pull zapisze stary kursor,
 * następny pull uzna to za reset i wyczyści telefon jeszcze raz.
 */
export async function resetDemo(): Promise<DemoResetResponse> {
  const res = await request<DemoResetResponse>('/demo/reset', { method: 'POST' });
  await clearLocalData();
  return res;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const body = typeof init.body === 'string' ? init.body : '';
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await res.text();
  addTransferredBytes(new Blob([body]).size, new Blob([text]).size);
  if (!res.ok) throw new Error(`Serwer odpowiedział ${res.status}`);
  return JSON.parse(text) as T;
}
