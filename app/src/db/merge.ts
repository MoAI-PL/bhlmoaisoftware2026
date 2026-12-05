// LWW per pole (docs/data-model.md §4): pole bierze wartość ze zdarzenia tylko,
// gdy HLC zdarzenia jest nowszy niż HLC ostatniej zmiany tego pola. Dzięki temu
// kolejność przyjścia zdarzeń nie ma znaczenia.
// TODO(T14): wykrywanie konfliktów pól krytycznych (CRITICAL_FIELDS).
import type { EntityName, SyncEvent } from '@moai/shared';
import type { EntityRow } from './db';

export function mergeEvent<E extends EntityName>(
  row: EntityRow<E> | undefined,
  event: SyncEvent<E>,
): { row: EntityRow<E>; changedFields: string[] } {
  const data = { ...(row?.data ?? {}) } as Record<string, unknown>;
  const fieldHlc = { ...(row?.fieldHlc ?? {}) } as Record<string, string>;
  const changedFields: string[] = [];

  for (const [field, value] of Object.entries(event.fields)) {
    const known = fieldHlc[field];
    if (known === undefined || event.hlc > known) {
      data[field] = value;
      fieldHlc[field] = event.hlc;
      changedFields.push(field);
    }
  }

  return {
    row: { id: event.entityId, data, fieldHlc } as unknown as EntityRow<E>,
    changedFields,
  };
}
