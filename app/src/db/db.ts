// Lokalna baza (IndexedDB przez Dexie) — źródło prawdy na urządzeniu, UI czyta tylko stąd.
//
// resource/report/vote/incident/team/checkin/patient/visit/outage  encje + HLC każdego pola (do LWW)
// outbox                              zdarzenia czekające na wysłanie
// seen                                id już zastosowanych zdarzeń (żeby QR + internet nie dublowały)
// conflicts                           konflikty pól krytycznych (T14)
// meta                                deviceId, zegar HLC, kursor sync
import Dexie, { type EntityTable } from 'dexie';
import type { EntityMap, EntityName, FieldConflict, Hlc, Id, Millis, SyncEvent } from '@moai/shared';

/** LocalRecord z id wyciągniętym na wierzch jako klucz tabeli. */
export interface EntityRow<E extends EntityName = EntityName> {
  id: Id;
  data: EntityMap[E];
  fieldHlc: Partial<Record<keyof EntityMap[E], Hlc>>;
}

export interface OutboxRow extends SyncEvent {
  /** Kolejność wysyłki = kolejność zmian. */
  seq?: number;
  queuedAt: Millis;
  /** Nieudane próby wysyłki, do backoffu w T13. */
  attempts: number;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export class LocalDb extends Dexie {
  resource!: EntityTable<EntityRow<'resource'>, 'id'>;
  report!: EntityTable<EntityRow<'report'>, 'id'>;
  vote!: EntityTable<EntityRow<'vote'>, 'id'>;
  incident!: EntityTable<EntityRow<'incident'>, 'id'>;
  team!: EntityTable<EntityRow<'team'>, 'id'>;
  checkin!: EntityTable<EntityRow<'checkin'>, 'id'>;
  patient!: EntityTable<EntityRow<'patient'>, 'id'>;
  visit!: EntityTable<EntityRow<'visit'>, 'id'>;
  outage!: EntityTable<EntityRow<'outage'>, 'id'>;
  outbox!: EntityTable<OutboxRow, 'seq'>;
  seen!: EntityTable<{ id: Id }, 'id'>;
  conflicts!: EntityTable<FieldConflict, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;

  constructor(name = 'cyfrowa-tarcza') {
    super(name);
    // Zmiana schematu = nowa wersja: this.version(2).stores({...})
    this.version(1).stores({
      resource: 'id, data.category',
      report: 'id, data.category, data.incidentId, data.reporterId, data.createdAt',
      vote: 'id, data.reportId',
      incident: 'id, data.status',
      team: 'id',
      outbox: '++seq, &id, entity',
      seen: 'id',
      conflicts: 'id, [entity+entityId]',
      meta: 'key',
    });
    this.version(2).stores({ checkin: 'id' });
    this.version(3).stores({ patient: 'id', visit: 'id, data.patientId, data.teamId', outage: 'id' });
  }

  entityTable<E extends EntityName>(entity: E): EntityTable<EntityRow<E>, 'id'> {
    return this.table(entity) as unknown as EntityTable<EntityRow<E>, 'id'>;
  }
}

export const db = new LocalDb();
