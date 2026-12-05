// Zapis zmian na urządzeniu. Zmiany lokalne i te z sync/QR przechodzą przez
// applyEvent(), więc wszędzie działa ta sama reguła scalania.
import {
  formatHlc,
  HLC_ZERO,
  mergeFields,
  parseHlc,
  receiveHlc,
  tickHlc,
  type Channel,
  type EntityMap,
  type EntityName,
  type FieldConflict,
  type Hlc,
  type HlcState,
  type MergeState,
  type Id,
  type SyncEvent,
} from '@moai/shared';
import { db, type EntityRow, type OutboxRow } from './db';

const ENTITY_TABLES = ['resource', 'report', 'vote', 'incident', 'team', 'checkin', 'patient', 'visit', 'outage'] as const;

// --- deviceId i zegar HLC ---

let deviceIdCache: Id | null = null;

/** Pseudonimowe id urządzenia, tworzone przy pierwszym uruchomieniu. */
export async function getDeviceId(): Promise<Id> {
  if (deviceIdCache) return deviceIdCache;
  const row = await db.meta.get('deviceId');
  if (row) return (deviceIdCache = row.value as Id);
  const id = crypto.randomUUID();
  await db.meta.put({ key: 'deviceId', value: id });
  return (deviceIdCache = id);
}

/** Do porównań w UI („Twoja zmiana”); null, zanim baza się wczyta. */
export function getDeviceIdSync(): Id | null {
  return deviceIdCache;
}

async function readClock(): Promise<HlcState> {
  return ((await db.meta.get('hlc'))?.value as HlcState | undefined) ?? HLC_ZERO;
}

/** Wołać wewnątrz transakcji obejmującej meta. */
async function nextLocalHlc(deviceId: Id): Promise<Hlc> {
  const next = tickHlc(await readClock(), Date.now());
  await db.meta.put({ key: 'hlc', value: next });
  return formatHlc(next, deviceId);
}

// --- zdarzenia ---

/** Zwraca false, gdy zdarzenie było już znane. Wołać wewnątrz transakcji z tabelą encji, seen i conflicts. */
async function applyEvent(event: SyncEvent): Promise<boolean> {
  if (await db.seen.get(event.id)) return false;
  const table = db.entityTable(event.entity);
  const current = await table.get(event.entityId);
  const { state, changedFields, conflicts } = mergeFields(current as MergeState | undefined, event);
  await table.put({ id: event.entityId, ...state } as unknown as EntityRow);

  // zmiana nowsza niż obie wersje konfliktu (np. czyjeś rozstrzygnięcie) zamyka go
  for (const field of changedFields) {
    await db.conflicts
      .where({ entity: event.entity, entityId: event.entityId })
      .filter((c) => c.field === field && c.local.hlc < event.hlc && c.remote.hlc < event.hlc)
      .delete();
  }
  for (const c of conflicts) {
    await db.conflicts.add({ ...c, id: crypto.randomUUID(), detectedAt: Date.now() });
  }

  await db.seen.put({ id: event.id });
  return true;
}

/** Zdarzenie → baza → outbox, w jednej transakcji. */
async function recordLocalChange<E extends EntityName>(
  entity: E,
  entityId: Id,
  op: 'create' | 'update',
  fields: Partial<EntityMap[E]>,
): Promise<SyncEvent<E>> {
  const deviceId = await getDeviceId();
  return db.transaction('rw', [db.table(entity), db.seen, db.outbox, db.meta, db.conflicts], async () => {
    const current = await db.entityTable(entity).get(entityId);
    // base = HLC pól sprzed zmiany; po nim T14 pozna, że ktoś równolegle zmienił to samo pole
    const base =
      op === 'update' && current
        ? (Object.fromEntries(
            Object.keys(fields)
              .filter((f) => current.fieldHlc[f as keyof EntityMap[E]] !== undefined)
              .map((f) => [f, current.fieldHlc[f as keyof EntityMap[E]]]),
          ) as SyncEvent<E>['base'])
        : undefined;

    const event: SyncEvent<E> = {
      id: crypto.randomUUID(),
      entity,
      entityId,
      op,
      fields,
      hlc: await nextLocalHlc(deviceId),
      ...(base && Object.keys(base).length > 0 ? { base } : {}),
      deviceId,
      channel: 'online',
    };

    await applyEvent(event);
    await db.outbox.add({ ...event, queuedAt: Date.now(), attempts: 0 } as OutboxRow);
    return event;
  });
}

/** data.id musi być ustawione (crypto.randomUUID()). */
export function createEntity<E extends EntityName>(entity: E, data: EntityMap[E]): Promise<SyncEvent<E>> {
  return recordLocalChange(entity, data.id, 'create', data);
}

/** Do zdarzenia trafiają tylko podane pola, np. updateEntity('resource', id, { level: 40 }). */
export function updateEntity<E extends EntityName>(
  entity: E,
  entityId: Id,
  fields: Partial<EntityMap[E]>,
): Promise<SyncEvent<E>> {
  return recordLocalChange(entity, entityId, 'update', fields);
}

/** Zdarzenia z serwera. Zwraca, ile było nowych (do paska „przeniesiono 3”). */
export function applyRemoteEvents(events: SyncEvent[], channel?: Channel): Promise<number> {
  const withChannel = channel ? events.map((e) => (e.channel ? e : { ...e, channel })) : events;
  return applyIncoming(withChannel, false);
}

/**
 * Paczka od kuriera. Nowe zdarzenia trafiają też do naszego outboxa, żeby
 * dotarły do serwera, gdy ten telefon złapie sieć, albo poszły dalej kolejnym kurierem.
 */
export function receiveCourierEvents(events: SyncEvent[]): Promise<number> {
  return applyIncoming(events, true);
}

async function applyIncoming(events: SyncEvent[], forward: boolean): Promise<number> {
  if (events.length === 0) return 0;
  const tables = [...ENTITY_TABLES.map((t) => db.table(t)), db.seen, db.meta, db.outbox, db.conflicts];
  return db.transaction('rw', tables, async () => {
    let clock = await readClock();
    let applied = 0;
    for (const event of events) {
      if (await applyEvent(event)) {
        applied += 1;
        if (forward) await db.outbox.add({ ...event, queuedAt: Date.now(), attempts: 0 } as OutboxRow);
      }
      // także dla znanych zdarzeń: nasza następna zmiana ma być po wszystkim, co widzieliśmy
      clock = receiveHlc(clock, event.hlc, Date.now());
    }
    await db.meta.put({ key: 'hlc', value: clock });
    return applied;
  });
}

/**
 * Rozstrzygnięcie konfliktu to zwykła zmiana z nowym HLC: trafia do outboxa
 * i u innych zamyka ten sam konflikt, bo jest nowsza od obu wersji.
 */
export async function resolveConflict(conflict: FieldConflict, value: unknown): Promise<void> {
  await updateEntity(conflict.entity, conflict.entityId, { [conflict.field]: value } as Partial<EntityMap[EntityName]>);
  await db.conflicts.delete(conflict.id);
}

// --- outbox (T13, T18) ---

export async function peekOutbox(limit = 100): Promise<OutboxRow[]> {
  return db.outbox.orderBy('seq').limit(limit).toArray();
}

// Pola lokalne outboxa (seq, queuedAt, attempts) nie wychodzą z telefonu.
export function toWireEvent(row: OutboxRow): SyncEvent {
  const { id, entity, entityId, op, fields, hlc, base, deviceId, channel } = row;
  return { id, entity, entityId, op, fields, hlc, ...(base ? { base } : {}), deviceId, channel };
}

/** eventIds = PushResponse.accepted */
export async function ackOutbox(eventIds: Id[]): Promise<void> {
  if (eventIds.length === 0) return;
  await db.outbox.where('id').anyOf(eventIds).delete();
}

export async function markOutboxAttempt(eventIds: Id[]): Promise<void> {
  await db.outbox.where('id').anyOf(eventIds).modify((row) => {
    row.attempts += 1;
  });
}

// --- kursor sync: seq ostatniego zdarzenia pobranego z serwera ---

export async function getSyncCursor(): Promise<number> {
  return ((await db.meta.get('cursor'))?.value as number | undefined) ?? 0;
}

export async function setSyncCursor(cursor: number): Promise<void> {
  await db.meta.put({ key: 'cursor', value: cursor });
}

/** dbId serwera, od którego pochodzi kursor (PullResponse.dbId). */
export async function getServerDbId(): Promise<Id | null> {
  return ((await db.meta.get('serverDbId'))?.value as Id | undefined) ?? null;
}

export async function setServerDbId(dbId: Id): Promise<void> {
  await db.meta.put({ key: 'serverDbId', value: dbId });
}

/**
 * Serwer stracił bazę: wszystko, co wie telefon, wraca do outboxa. Jedno zdarzenie
 * na każdy znacznik HLC w rekordzie, więc LWW per pole działa jak przed utratą.
 * Id zależy tylko od treści, więc dwa telefony z tymi samymi danymi nie zdublują ich na serwerze.
 */
export async function queueLocalSnapshot(): Promise<number> {
  return db.transaction('rw', [...ENTITY_TABLES.map((t) => db.table(t)), db.outbox], async () => {
    let queued = 0;
    for (const entity of ENTITY_TABLES) {
      for (const row of await db.entityTable(entity).toArray()) {
        const byHlc = new Map<Hlc, Record<string, unknown>>();
        for (const [field, hlc] of Object.entries(row.fieldHlc) as [string, Hlc][]) {
          const fields = byHlc.get(hlc) ?? {};
          fields[field] = (row.data as unknown as Record<string, unknown>)[field];
          byHlc.set(hlc, fields);
        }
        for (const [hlc, fields] of byHlc) {
          const id = `restore:${entity}:${row.id}:${hlc}`;
          if ((await db.outbox.where('id').equals(id).count()) > 0) continue;
          await db.outbox.add({
            id,
            entity,
            entityId: row.id,
            op: 'update',
            fields,
            hlc,
            deviceId: parseHlc(hlc).deviceId,
            channel: 'online',
            queuedAt: Date.now(),
            attempts: 0,
          } as OutboxRow);
          queued += 1;
        }
      }
    }
    return queued;
  });
}

/** Do „Reset demo” (T42). deviceId zostaje. */
export async function clearLocalData(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const deviceId = await db.meta.get('deviceId');
    await Promise.all(db.tables.map((t) => t.clear()));
    if (deviceId) await db.meta.put(deviceId);
  });
}
