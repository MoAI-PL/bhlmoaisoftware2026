// Jeden cykl synchronizacji z serwerem: najpierw push outboxa, potem pull delt
// od kursora (docs/data-model.md §5). Każdy krok jest bezpieczny do powtórzenia:
// serwer ignoruje znane id zdarzeń, a my ignorujemy zdarzenia już widziane.
import {
  jsonSize,
  PACKED_TYPE,
  packBody,
  unpackBody,
  type DemoResetResponse,
  type PullResponse,
  type PushRequest,
  type PushResponse,
} from '@moai/shared';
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
      res = await request<PushResponse>('/sync/push', { deviceId, events } satisfies PushRequest);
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
  const res = await request<DemoResetResponse>('/demo/reset', null);
  await clearLocalData();
  return res;
}

let serverTakesPacked = true;

/**
 * GET bez `body`, POST z `body` (null = puste). W obie strony idzie MessagePack + deflate,
 * a licznik w pasku pokazuje prawdziwe bajty i dla porównania rozmiar w JSON.
 */
async function request<T>(path: string, body?: unknown): Promise<T> {
  let sendBody: Uint8Array | undefined;
  if (body !== undefined && body !== null) {
    sendBody = serverTakesPacked ? packBody(body) : new TextEncoder().encode(JSON.stringify(body));
  }
  const res = await fetch(apiUrl(path), {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Accept: PACKED_TYPE,
      ...(sendBody ? { 'Content-Type': serverTakesPacked ? PACKED_TYPE : 'application/json' } : {}),
    },
    body: sendBody as BodyInit | undefined,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  // Starszy serwer nie zna paczek (415): od teraz wysyłamy mu JSON.
  if (res.status === 415 && serverTakesPacked) {
    serverTakesPacked = false;
    return request<T>(path, body);
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!res.ok) {
    addTransferredBytes(sendBody?.length ?? 0, bytes.length);
    throw new Error(`Serwer odpowiedział ${res.status}`);
  }

  const packed = res.headers.get('content-type')?.startsWith(PACKED_TYPE);
  const data = packed ? unpackBody<T>(bytes) : (JSON.parse(new TextDecoder().decode(bytes)) as T);
  addTransferredBytes(sendBody?.length ?? 0, bytes.length, sendBody ? jsonSize(body) : 0, jsonSize(data));
  return data;
}
