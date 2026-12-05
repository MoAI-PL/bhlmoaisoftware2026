// Jeden cykl synchronizacji z serwerem: najpierw push outboxa, potem pull delt
// od kursora (docs/data-model.md §5). Każdy krok jest bezpieczny do powtórzenia:
// serwer ignoruje znane id zdarzeń, a my ignorujemy zdarzenia już widziane.
import type { PullResponse, PushRequest, PushResponse, SyncEvent } from '@moai/shared';
import { apiUrl } from '../api';
import {
  ackOutbox,
  applyRemoteEvents,
  getDeviceId,
  getSyncCursor,
  markOutboxAttempt,
  peekOutbox,
  setSyncCursor,
} from '../db/local';
import type { OutboxRow } from '../db/db';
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
  const pushed = await pushOutbox();
  const pulled = await pullChanges();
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
    pulled += await applyRemoteEvents(res.events);
    // kursor zapisujemy dopiero po zastosowaniu zdarzeń, więc przerwany pull niczego nie gubi
    cursor = res.cursor;
    await setSyncCursor(cursor);
    if (!res.hasMore) return pulled;
  }
}

// Pola lokalne outboxa (seq, queuedAt, attempts) nie idą do serwera.
function toWireEvent(row: OutboxRow): SyncEvent {
  const { id, entity, entityId, op, fields, hlc, base, deviceId, channel } = row;
  return { id, entity, entityId, op, fields, hlc, ...(base ? { base } : {}), deviceId, channel };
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
