// Rotujące, zahaszowane identyfikatory. Obcy widzą losowe bajty, które zmieniają
// się co okno czasowe; rodzina z tym samym sekretem umie je przeliczyć.
// Web Crypto działa i w przeglądarce (symulator), i w Node (testy).
import { BEACON_ID_BYTES, BEACON_PREFIX, DEMO_WINDOW_SECONDS, SIGHTING_TTL_S, WINDOW_SECONDS, type Sighting } from './protocol';

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();

export function generateSecret(): Uint8Array {
  return globalThis.crypto.getRandomValues(new Uint8Array(32));
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

export function windowIndex(unixSeconds: number, windowSeconds = WINDOW_SECONDS): number {
  return Math.floor(unixSeconds / windowSeconds);
}

/** uint64 big-endian, 8 bajtów */
export function uint64be(n: number): Uint8Array {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, BigInt(n));
  return out;
}

async function hmacKey(secret: Uint8Array) {
  return subtle.importKey('raw', secret as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

/** beaconId dla danego okna: pierwsze 14 bajtów HMAC-SHA256(secret, uint64_be(windowIndex)). */
export async function beaconIdForWindow(secret: Uint8Array, index: number): Promise<string> {
  const mac = new Uint8Array(await subtle.sign('HMAC', await hmacKey(secret), uint64be(index) as BufferSource));
  return toHex(mac.slice(0, BEACON_ID_BYTES));
}

export function beaconIdAt(secret: Uint8Array, unixSeconds: number, windowSeconds = WINDOW_SECONDS): Promise<string> {
  return beaconIdForWindow(secret, windowIndex(unixSeconds, windowSeconds));
}

/** Wszystkie beaconId z przedziału [fromS, toS]. */
export async function beaconIdsInRange(secret: Uint8Array, fromS: number, toS: number, windowSeconds = WINDOW_SECONDS): Promise<string[]> {
  const key = await hmacKey(secret);
  const ids: string[] = [];
  for (let i = windowIndex(fromS, windowSeconds); i <= windowIndex(toS, windowSeconds); i++) {
    const mac = new Uint8Array(await subtle.sign('HMAC', key, uint64be(i) as BufferSource));
    ids.push(toHex(mac.slice(0, BEACON_ID_BYTES)));
  }
  return ids;
}

/** Hashe, których rodzina szuka w bazie: ostatnie 48 h i jedno okno do przodu (zegary się rozjeżdżają). */
export async function idsToMatch(secret: Uint8Array, nowS: number, demo: boolean): Promise<Set<string>> {
  const ids = await beaconIdsInRange(secret, nowS - SIGHTING_TTL_S, nowS + WINDOW_SECONDS, WINDOW_SECONDS);
  if (demo) ids.push(...(await beaconIdsInRange(secret, nowS - SIGHTING_TTL_S, nowS + DEMO_WINDOW_SECONDS, DEMO_WINDOW_SECONDS)));
  return new Set(ids);
}

/** UUID do reklamy BLE: 0DA1 + 14 bajtów hasha, wielkie litery jak w CBUUID.uuidString. */
export function beaconUuid(beaconIdHex: string): string {
  const hex = (toHex(Uint8Array.from(BEACON_PREFIX)) + beaconIdHex).toUpperCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Odwrotność beaconUuid; null, gdy to nie nasz beacon. */
export function parseBeaconUuid(uuid: string): string | null {
  const hex = uuid.replace(/-/g, '').toLowerCase();
  return /^0da1[0-9a-f]{28}$/.test(hex) ? hex.slice(4) : null;
}

/** id wpisu: ten sam beacon w tej samej minucie to jeden wpis, kto by go nie zobaczył. */
export async function sightingId(beaconIdHex: string, seenAt: number): Promise<string> {
  const digest = new Uint8Array(await subtle.digest('SHA-256', enc.encode(`${beaconIdHex}_${Math.floor(seenAt / 60)}`)));
  return toHex(digest).slice(0, 16);
}

export async function newSighting(fields: Omit<Sighting, 'id' | 'hops' | 'expiresAt'>): Promise<Sighting> {
  return {
    id: await sightingId(fields.beaconIdHex, fields.seenAt),
    ...fields,
    hops: 0,
    expiresAt: fields.seenAt + SIGHTING_TTL_S,
  };
}

/** Token dla ratowników: hashe tylko z wybranego okresu, bez stałego sekretu. */
export async function rescueToken(secret: Uint8Array, label: string, fromS: number, toS: number, windowSeconds = WINDOW_SECONDS) {
  return {
    v: 1 as const,
    type: 'rescue' as const,
    label,
    expiresAt: toS + SIGHTING_TTL_S,
    tokens: await beaconIdsInRange(secret, fromS, toS, windowSeconds),
  };
}
