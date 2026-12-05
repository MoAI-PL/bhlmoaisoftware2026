// Wspólny protokół Odnalezieni. Swift w ios/ ma robić dokładnie to samo,
// opis słowami jest w docs/protokol.md.

/** Pierwsze 2 bajty UUID beaconu, po nich 14 bajtów hasha. */
export const BEACON_PREFIX = [0x0d, 0xa1] as const;
export const BEACON_ID_BYTES = 14;

export const WINDOW_SECONDS = 900;
export const DEMO_WINDOW_SECONDS = 30;

export const SIGHTING_TTL_S = 48 * 3600;
export const MAX_HOPS = 10;
export const DIGEST_LIMIT = 200;
export const BATCH_LIMIT = 50;
/** Wpis z czasem z przyszłości o więcej niż tyle odrzucamy. */
export const MAX_CLOCK_SKEW_S = 5 * 60;

export const MESH_SERVICE_TYPE = 'odnalezieni-msh';
export const GATT_SERVICE_UUID = '6F646E31-0000-4000-8000-000000000001';
export const GATT_RX_UUID = '6F646E31-0000-4000-8000-000000000002';
export const GATT_TX_UUID = '6F646E31-0000-4000-8000-000000000003';

export interface Sighting {
  /** 16 znaków hex z SHA-256(beaconIdHex + '_' + floor(seenAt / 60)) */
  id: string;
  /** 28 znaków hex (14 bajtów) */
  beaconIdHex: string;
  /** sekundy Unix */
  seenAt: number;
  lat: number;
  lon: number;
  /** -1, gdy GPS nie miał jeszcze pozycji */
  accuracyM: number;
  rssi: number;
  /** 0 = własne wykrycie BLE, więcej = z siatki */
  hops: number;
  expiresAt: number;
}

export interface FollowedPerson {
  id: string;
  name: string;
  secretBase64?: string;
  rescueTokens?: string[];
  expiresAt?: number;
}

/** Wiadomości między telefonami. Ten sam JSON w Multipeer, GATT, QR i skrzynce online. */
export type SyncMessage =
  | { type: 'digest'; ids: string[] }
  | { type: 'batch'; sightings: Sighting[] }
  | { type: 'done' };

/** Co może być w kodzie QR. */
export type QrPayload =
  | { v: 1; type: 'person'; name: string; secret: string }
  | { v: 1; type: 'rescue'; label: string; expiresAt: number; tokens: string[] }
  | { v: 1; type: 'batch'; sightings: Sighting[] };

const HEX_28 = /^[0-9a-f]{28}$/;
const HEX_16 = /^[0-9a-f]{16}$/;

export function isValidSighting(s: Sighting, nowS: number): boolean {
  return (
    HEX_28.test(s.beaconIdHex) &&
    HEX_16.test(s.id) &&
    Number.isFinite(s.seenAt) &&
    s.seenAt <= nowS + MAX_CLOCK_SKEW_S &&
    s.expiresAt > nowS &&
    s.lat >= -90 &&
    s.lat <= 90 &&
    s.lon >= -180 &&
    s.lon <= 180 &&
    Number.isInteger(s.hops) &&
    s.hops >= 0 &&
    s.hops <= MAX_HOPS
  );
}

/** Dokłada wpisy do bazy. Przy powtórce zostaje wersja z mniejszą liczbą skoków. Zwraca liczbę nowych. */
export function mergeSightings(store: Map<string, Sighting>, incoming: Sighting[], nowS: number): number {
  let added = 0;
  for (const s of incoming) {
    if (!isValidSighting(s, nowS)) continue;
    const old = store.get(s.id);
    if (!old) added++;
    if (!old || s.hops < old.hops) store.set(s.id, s);
  }
  return added;
}

/** Identyfikatory do wiadomości digest: najnowsze niewygasłe. */
export function digestIds(store: Map<string, Sighting>, nowS: number): string[] {
  return [...store.values()]
    .filter((s) => s.expiresAt > nowS)
    .sort((a, b) => b.seenAt - a.seenAt)
    .slice(0, DIGEST_LIMIT)
    .map((s) => s.id);
}

/** Wpisy, których brakuje rozmówcy, z podbitym licznikiem skoków. */
export function missingFor(store: Map<string, Sighting>, theirIds: string[], nowS: number): Sighting[] {
  const theirs = new Set(theirIds);
  return [...store.values()]
    .filter((s) => !theirs.has(s.id) && s.expiresAt > nowS && s.hops < MAX_HOPS)
    .map((s) => ({ ...s, hops: s.hops + 1 }));
}

/** Dzieli wpisy na wiadomości batch po BATCH_LIMIT. */
export function batches(sightings: Sighting[]): SyncMessage[] {
  const out: SyncMessage[] = [];
  for (let i = 0; i < sightings.length; i += BATCH_LIMIT) out.push({ type: 'batch', sightings: sightings.slice(i, i + BATCH_LIMIT) });
  return out;
}

/** Odległość z siły sygnału: model log-distance, -59 dBm na 1 m, wykładnik 2,5. */
export function distanceFromRssi(rssi: number): number {
  return Math.pow(10, (-59 - rssi) / (10 * 2.5));
}

export function distanceLabel(m: number): string {
  if (m < 2) return '< 2 m';
  if (m < 10) return 'ok. 5 m';
  if (m < 30) return 'ok. 15 m';
  return '> 30 m';
}
