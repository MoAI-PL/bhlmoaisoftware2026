import { isHex } from './bytes.ts';
import { MAX_HOPS, newestFirst } from './sighting.ts';
import type { Sighting } from './sighting.ts';

export const DIGEST_LIMIT = 200;
export const BATCH_LIMIT = 50;

export interface DigestMessage {
  type: 'digest';
  ids: string[];
}

export interface BatchMessage {
  type: 'batch';
  sightings: Sighting[];
}

export interface DoneMessage {
  type: 'done';
}

export type SyncMessage = DigestMessage | BatchMessage | DoneMessage;

// digest: id niewygasłych wpisów, maks. 200 najnowszych
export function makeDigest(sightings: Iterable<Sighting>, nowSeconds: number): DigestMessage {
  const alive = [...sightings].filter((s) => s.expiresAt > nowSeconds);
  return { type: 'digest', ids: newestFirst(alive).slice(0, DIGEST_LIMIT).map((s) => s.id) };
}

// Odpowiedź na cudzy digest: to, czego druga strona nie ma, z hops + 1, po 50 w paczce,
// razem maks. 200 najnowszych. Pełny digest (200 id) pokazuje tylko najnowsze wpisy drugiej strony,
// więc starszych od najstarszego z nich, który znamy, nie wysyłamy: pewnie już je ma.
export function makeBatches(sightings: Iterable<Sighting>, theirIds: Iterable<string>, nowSeconds: number): BatchMessage[] {
  const known = new Set(theirIds);
  const all = newestFirst(sightings);
  let cutoff = -Infinity;
  if (known.size >= DIGEST_LIMIT) {
    for (const s of all) {
      if (known.has(s.id)) cutoff = s.seenAt;
    }
  }
  const toSend = all
    .filter((s) => !known.has(s.id) && s.expiresAt > nowSeconds && s.hops < MAX_HOPS && s.seenAt >= cutoff)
    .slice(0, DIGEST_LIMIT)
    .map((s) => ({ ...s, hops: s.hops + 1 }));

  const batches: BatchMessage[] = [];
  for (let i = 0; i < toSend.length; i += BATCH_LIMIT) {
    batches.push({ type: 'batch', sightings: toSend.slice(i, i + BATCH_LIMIT) });
  }
  return batches;
}

export function encodeMessage(message: SyncMessage): string {
  return JSON.stringify(message);
}

// Sprawdza tylko kształt wiadomości. Wpisy z batch waliduje mergeSightings.
export function decodeMessage(text: string): SyncMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const msg = data as Record<string, unknown>;

  switch (msg.type) {
    case 'digest':
      if (!Array.isArray(msg.ids) || msg.ids.length > DIGEST_LIMIT) return null;
      if (!msg.ids.every((id) => isHex(id, 16))) return null;
      return { type: 'digest', ids: msg.ids as string[] };
    case 'batch':
      if (!Array.isArray(msg.sightings) || msg.sightings.length > BATCH_LIMIT) return null;
      return { type: 'batch', sightings: msg.sightings as Sighting[] };
    case 'done':
      return { type: 'done' };
    default:
      return null;
  }
}
