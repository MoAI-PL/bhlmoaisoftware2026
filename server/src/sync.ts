import type { DatabaseSync } from 'node:sqlite';
import type {
  Channel,
  EntityName,
  PullResponse,
  PushResponse,
  StoredEvent,
  SyncEvent,
} from '@moai/shared';

const ENTITIES: EntityName[] = ['resource', 'report', 'vote', 'incident', 'team', 'checkin', 'patient', 'visit', 'outage'];
const CHANNELS: Channel[] = ['online', 'qr', 'sms'];
const HLC_RE = /^\d{13}-[0-9a-f]{4}-.+$/;

export const MAX_PUSH_EVENTS = 500;
export const DEFAULT_PULL_LIMIT = 200;
export const MAX_PULL_LIMIT = 1000;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/** Zwraca powód odrzucenia albo null, jeśli zdarzenie jest poprawne. */
export function validateEvent(e: unknown): string | null {
  if (!isObject(e)) return 'zdarzenie nie jest obiektem';
  if (!isText(e.id)) return 'brak id';
  if (!ENTITIES.includes(e.entity as EntityName)) return 'nieznana encja';
  if (!isText(e.entityId)) return 'brak entityId';
  if (e.op !== 'create' && e.op !== 'update') return 'op musi być create albo update';
  if (!isObject(e.fields)) return 'fields musi być obiektem';
  if (typeof e.hlc !== 'string' || !HLC_RE.test(e.hlc)) return 'niepoprawny znacznik HLC';
  if (e.base !== undefined && !isObject(e.base)) return 'base musi być obiektem';
  if (!isText(e.deviceId)) return 'brak deviceId';
  if (e.channel !== undefined && !CHANNELS.includes(e.channel as Channel)) return 'nieznany kanał';
  return null;
}

// Cała paczka w jednej transakcji. Błędne zdarzenia trafiają do rejected,
// a znane id są potwierdzane bez ponownego zapisu (idempotencja).
export function pushEvents(db: DatabaseSync, events: unknown[]): PushResponse {
  const accepted: string[] = [];
  const rejected: { id: string; reason: string }[] = [];

  const insert = db.prepare(`
    INSERT OR IGNORE INTO events
      (id, entity, entity_id, op, fields, hlc, base, device_id, channel, received_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const raw of events) {
      const reason = validateEvent(raw);
      if (reason) {
        const id = isObject(raw) && typeof raw.id === 'string' ? raw.id : '?';
        rejected.push({ id, reason });
        continue;
      }
      const e = raw as SyncEvent;
      // Zdarzenie przyniesione kodem QR i wysłane później przez sieć zostaje "qr".
      const channel: Channel = e.channel ?? 'online';

      const res = insert.run(
        e.id, e.entity, e.entityId, e.op,
        JSON.stringify(e.fields), e.hlc,
        e.base ? JSON.stringify(e.base) : null,
        e.deviceId, channel, Date.now(),
      );
      if (res.changes > 0) applyToState(db, e);
      accepted.push(e.id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { accepted, rejected, cursor: currentCursor(db) };
}

// LWW per pole: pole przyjmuje nową wartość tylko przy większym HLC.
// Kolejność, w jakiej zdarzenia dotrą, nie zmienia wyniku.
function applyToState(db: DatabaseSync, e: SyncEvent): void {
  const row = db
    .prepare('SELECT data, field_hlc FROM state WHERE entity = ? AND entity_id = ?')
    .get(e.entity, e.entityId) as unknown as { data: string; field_hlc: string } | undefined;

  const data: Record<string, unknown> = row ? JSON.parse(row.data) : {};
  const fieldHlc: Record<string, string> = row ? JSON.parse(row.field_hlc) : {};

  for (const [field, value] of Object.entries(e.fields)) {
    const known = fieldHlc[field];
    if (known === undefined || e.hlc > known) {
      data[field] = value;
      fieldHlc[field] = e.hlc;
    }
  }

  db.prepare(`
    INSERT INTO state (entity, entity_id, data, field_hlc) VALUES (?, ?, ?, ?)
    ON CONFLICT (entity, entity_id) DO UPDATE SET data = excluded.data, field_hlc = excluded.field_hlc
  `).run(e.entity, e.entityId, JSON.stringify(data), JSON.stringify(fieldHlc));
}

export function pullEvents(db: DatabaseSync, since: number, limit: number): PullResponse {
  // limit + 1, żeby wiedzieć, czy jest następna strona
  const rows = db
    .prepare('SELECT * FROM events WHERE seq > ? ORDER BY seq LIMIT ?')
    .all(since, limit + 1) as unknown as EventRow[];

  const hasMore = rows.length > limit;
  const events = rows.slice(0, limit).map(rowToEvent);
  const cursor = events.length > 0 ? events[events.length - 1].seq : since;
  return { events, cursor, hasMore, ...dbInfo(db) };
}

export function dbInfo(db: DatabaseSync): { dbId: string; resetAt: number | null } {
  const rows = db.prepare('SELECT key, value FROM meta').all() as unknown as { key: string; value: string }[];
  const meta = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { dbId: meta.dbId, resetAt: meta.resetAt ? Number(meta.resetAt) : null };
}

export function readState(db: DatabaseSync): Record<string, unknown[]> {
  const rows = db
    .prepare('SELECT entity, entity_id, data FROM state ORDER BY entity, entity_id')
    .all() as unknown as { entity: string; entity_id: string; data: string }[];
  const out: Record<string, unknown[]> = Object.fromEntries(ENTITIES.map((e) => [e, []]));
  for (const r of rows) out[r.entity].push({ id: r.entity_id, ...JSON.parse(r.data) });
  return out;
}

export function currentCursor(db: DatabaseSync): number {
  const row = db.prepare('SELECT COALESCE(MAX(seq), 0) AS seq FROM events').get() as unknown as { seq: number };
  return row.seq;
}

interface EventRow {
  seq: number;
  id: string;
  entity: string;
  entity_id: string;
  op: string;
  fields: string;
  hlc: string;
  base: string | null;
  device_id: string;
  channel: string;
}

function rowToEvent(r: EventRow): StoredEvent {
  return {
    seq: r.seq,
    id: r.id,
    entity: r.entity as EntityName,
    entityId: r.entity_id,
    op: r.op as 'create' | 'update',
    fields: JSON.parse(r.fields),
    hlc: r.hlc,
    ...(r.base ? { base: JSON.parse(r.base) } : {}),
    deviceId: r.device_id,
    channel: r.channel as Channel,
  };
}
