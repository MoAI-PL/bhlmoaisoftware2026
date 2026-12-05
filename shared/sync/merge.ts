// Scalanie zdarzenia z lokalnym rekordem (docs/data-model.md §4).
//
// Zwykłe pola: LWW, wygrywa wartość z nowszym HLC. Kolejność przychodzenia
// zdarzeń nie ma znaczenia.
//
// Pola krytyczne (CRITICAL_FIELDS): jeśli autor zdarzenia nie widział naszej
// ostatniej zmiany tego pola (base < nasz HLC) i wartości się różnią, to dwie
// osoby zmieniły to samo niezależnie. Nadal stosujemy LWW, żeby UI coś pokazywał,
// ale zgłaszamy konflikt do rozstrzygnięcia przez człowieka.
import { parseHlc } from '../hlc';
import { CRITICAL_FIELDS, type EntityName, type FieldConflict, type Hlc, type SyncEvent } from '../types';

export interface MergeState {
  data: Record<string, unknown>;
  fieldHlc: Record<string, Hlc>;
}

/** Konflikt bez id i czasu wykrycia, te nadaje zapisujący. */
export type DetectedConflict = Omit<FieldConflict, 'id' | 'detectedAt'>;

export interface MergeResult {
  state: MergeState;
  changedFields: string[];
  conflicts: DetectedConflict[];
}

export function mergeFields(current: MergeState | undefined, event: SyncEvent): MergeResult {
  const data = { ...(current?.data ?? {}) };
  const fieldHlc = { ...(current?.fieldHlc ?? {}) };
  const critical = (CRITICAL_FIELDS[event.entity] ?? []) as string[];
  const base = (event.base ?? {}) as Record<string, Hlc | undefined>;
  const changedFields: string[] = [];
  const conflicts: DetectedConflict[] = [];

  for (const [field, value] of Object.entries(event.fields)) {
    const localHlc = fieldHlc[field];
    const seenByAuthor = base[field];

    if (
      critical.includes(field) &&
      localHlc !== undefined &&
      seenByAuthor !== undefined &&
      localHlc > seenByAuthor &&
      !sameValue(data[field], value)
    ) {
      const mine = { value: data[field], hlc: localHlc, deviceId: parseHlc(localHlc).deviceId };
      const theirs = { value, hlc: event.hlc, deviceId: event.deviceId };
      // „local” to zawsze wersja, która była tu wcześniej, „remote” ta, która właśnie przyszła
      conflicts.push({ entity: event.entity as EntityName, entityId: event.entityId, field, local: mine, remote: theirs });
    }

    if (localHlc === undefined || event.hlc > localHlc) {
      data[field] = value;
      fieldHlc[field] = event.hlc;
      changedFields.push(field);
    }
  }

  return { state: { data, fieldHlc }, changedFields, conflicts };
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
