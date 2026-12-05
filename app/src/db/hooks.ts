// useLiveQuery sam odświeża komponent po każdej zmianie w IndexedDB (naszej albo z sync/QR).
import { useLiveQuery } from 'dexie-react-hooks';
import type { EntityMap, EntityName, Id } from '@moai/shared';
import { db } from './db';

/** np. useEntities('resource') dla mapy */
export function useEntities<E extends EntityName>(entity: E): EntityMap[E][] | undefined {
  return useLiveQuery(async () => (await db.entityTable(entity).toArray()).map((r) => r.data), [entity]);
}

export function useEntity<E extends EntityName>(entity: E, id: Id | null): EntityMap[E] | undefined {
  return useLiveQuery(
    async () => (id ? (await db.entityTable(entity).get(id))?.data : undefined),
    [entity, id],
  );
}

export function useOutboxCount(): number {
  return useLiveQuery(() => db.outbox.count(), [], 0);
}

export function useConflicts() {
  return useLiveQuery(() => db.conflicts.toArray(), [], []);
}
