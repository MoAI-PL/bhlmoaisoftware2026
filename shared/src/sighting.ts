import { isHex, toHex, utf8 } from './bytes.ts';

export const SIGHTING_TTL_SECONDS = 48 * 3600;
export const MAX_HOPS = 10;
export const MAX_FUTURE_SKEW_SECONDS = 5 * 60;
export const STORE_LIMIT = 5000;

// Status, który szukana osoba wysyła sama („Daj znać bliskim”)
export const PERSON_STATUSES = ['ok', 'help', 'medical'] as const;
export type PersonStatus = (typeof PERSON_STATUSES)[number];

export const PERSON_STATUS_TEXT: Record<PersonStatus, string> = {
  ok: 'Daje znać: wszystko w porządku',
  help: 'Prosi o pomoc',
  medical: 'Potrzebna pomoc medyczna',
};

export interface Sighting {
  id: string;
  beaconIdHex: string;
  seenAt: number;
  lat: number;
  lon: number;
  accuracyM: number;
  rssi: number;
  hops: number;
  expiresAt: number;
  // tylko we wpisie wysłanym przez samą osobę
  status?: PersonStatus;
}

// id = pierwsze 16 znaków hex z SHA-256(beaconIdHex + status + "_" + minuta);
// bez statusu to po prostu beaconIdHex + "_" + minuta
export async function sightingId(beaconIdHex: string, seenAt: number, status?: PersonStatus): Promise<string> {
  const source = `${beaconIdHex}${status ?? ''}_${Math.floor(seenAt / 60)}`;
  const digest = await crypto.subtle.digest('SHA-256', utf8(source) as BufferSource);
  return toHex(new Uint8Array(digest)).slice(0, 16);
}

export interface NewSighting {
  beaconIdHex: string;
  seenAt: number;
  lat: number;
  lon: number;
  accuracyM: number;
  rssi: number;
  hops?: number;
  status?: PersonStatus;
}

export async function makeSighting(input: NewSighting): Promise<Sighting> {
  const sighting: Sighting = {
    id: await sightingId(input.beaconIdHex, input.seenAt, input.status),
    beaconIdHex: input.beaconIdHex,
    seenAt: input.seenAt,
    lat: input.lat,
    lon: input.lon,
    accuracyM: input.accuracyM,
    rssi: input.rssi,
    hops: input.hops ?? 0,
    expiresAt: input.seenAt + SIGHTING_TTL_SECONDS,
  };
  if (input.status) sighting.status = input.status;
  return sighting;
}

function isNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

// Zwraca powód odrzucenia albo null, gdy wpis jest poprawny
export function sightingProblem(value: unknown, nowSeconds: number): string | null {
  if (typeof value !== 'object' || value === null) return 'to nie jest obiekt';
  const s = value as Record<string, unknown>;
  if (!isHex(s.id, 16)) return 'zły format id';
  if (!isHex(s.beaconIdHex, 28)) return 'zły format beaconIdHex';
  for (const key of ['seenAt', 'lat', 'lon', 'accuracyM', 'rssi', 'hops', 'expiresAt']) {
    if (!isNum(s[key])) return `brak liczby w polu ${key}`;
  }
  const seenAt = s.seenAt as number;
  const hops = s.hops as number;
  if ((s.expiresAt as number) <= nowSeconds) return 'wpis wygasł';
  if (seenAt + SIGHTING_TTL_SECONDS <= nowSeconds) return 'wpis wygasł';
  if (seenAt > nowSeconds + MAX_FUTURE_SKEW_SECONDS) return 'czas z przyszłości';
  if (!Number.isInteger(hops) || hops < 0 || hops > MAX_HOPS) return 'zła liczba skoków';
  if (Math.abs(s.lat as number) > 90 || Math.abs(s.lon as number) > 180) return 'współrzędne spoza zakresu';
  if (s.status !== undefined && !PERSON_STATUSES.includes(s.status as PersonStatus)) return 'nieznany status';
  return null;
}

export function isValidSighting(value: unknown, nowSeconds: number): value is Sighting {
  return sightingProblem(value, nowSeconds) === null;
}

// Bierze tylko pola z protokołu, żeby do bazy nie trafiło nic więcej
function clean(s: Sighting): Sighting {
  const { id, beaconIdHex, seenAt, lat, lon, accuracyM, rssi, hops, expiresAt, status } = s;
  const out: Sighting = { id, beaconIdHex, seenAt, lat, lon, accuracyM, rssi, hops, expiresAt };
  if (status) out.status = status;
  return out;
}

export interface MergeResult {
  added: Sighting[];
  improved: Sighting[];
  rejected: { value: unknown; reason: string }[];
}

// Scala przychodzące wpisy z bazą (mapa po id). Przy duplikacie zostaje mniejsze hops.
export function mergeSightings(store: Map<string, Sighting>, incoming: unknown[], nowSeconds: number): MergeResult {
  const result: MergeResult = { added: [], improved: [], rejected: [] };
  for (const value of incoming) {
    const reason = sightingProblem(value, nowSeconds);
    if (reason) {
      result.rejected.push({ value, reason });
      continue;
    }
    const s = clean(value as Sighting);
    const existing = store.get(s.id);
    if (!existing) {
      store.set(s.id, s);
      result.added.push(s);
    } else if (s.hops < existing.hops) {
      store.set(s.id, s);
      result.improved.push(s);
    }
  }
  return result;
}

// Usuwa wygasłe i przycina do limitu, najstarsze wypadają
export function pruneSightings(store: Map<string, Sighting>, nowSeconds: number, limit = STORE_LIMIT): number {
  let removed = 0;
  for (const [id, s] of store) {
    if (s.expiresAt <= nowSeconds) {
      store.delete(id);
      removed++;
    }
  }
  if (store.size > limit) {
    const oldest = [...store.values()].sort((a, b) => a.seenAt - b.seenAt).slice(0, store.size - limit);
    for (const s of oldest) store.delete(s.id);
    removed += oldest.length;
  }
  return removed;
}

export function newestFirst(sightings: Iterable<Sighting>): Sighting[] {
  return [...sightings].sort((a, b) => b.seenAt - a.seenAt || a.id.localeCompare(b.id));
}

// Model log-distance: 10 ^ ((-59 - rssi) / 25) metrów
export function distanceFromRssi(rssi: number): number {
  return Math.pow(10, (-59 - rssi) / 25);
}

export function distanceLabel(meters: number): string {
  if (meters < 2) return '< 2 m';
  if (meters <= 10) return 'ok. 5 m';
  if (meters <= 30) return 'ok. 15 m';
  return '> 30 m';
}
