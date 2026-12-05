import { fromBase64Url, toBase64Url, toHex, uint64BE } from './bytes.ts';

export const WINDOW_SECONDS = 900;
export const DEMO_WINDOW_SECONDS = 30;
export const BEACON_ID_BYTES = 14;
export const SECRET_BYTES = 32;
export const UUID_PREFIX = '0DA1';
export const MATCH_HISTORY_SECONDS = 48 * 3600;

export function windowSecondsFor(demoMode: boolean): number {
  return demoMode ? DEMO_WINDOW_SECONDS : WINDOW_SECONDS;
}

export function windowIndex(unixSeconds: number, windowSeconds: number = WINDOW_SECONDS): number {
  return Math.floor(unixSeconds / windowSeconds);
}

export function randomSecret(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(SECRET_BYTES));
}

export function secretToBase64Url(secret: Uint8Array): string {
  return toBase64Url(secret);
}

export function secretFromBase64Url(text: string): Uint8Array {
  const secret = fromBase64Url(text);
  if (secret.length !== SECRET_BYTES) {
    throw new Error(`sekret musi mieć ${SECRET_BYTES} bajty, ma ${secret.length}`);
  }
  return secret;
}

async function hmacKey(secret: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', secret as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

// beaconId = pierwsze 14 bajtów HMAC-SHA256(sekret, uint64_be(windowIndex))
export async function beaconIdFor(secret: Uint8Array, index: number): Promise<Uint8Array> {
  const key = await hmacKey(secret);
  return beaconIdWithKey(key, index);
}

async function beaconIdWithKey(key: CryptoKey, index: number): Promise<Uint8Array> {
  const mac = await crypto.subtle.sign('HMAC', key, uint64BE(index) as BufferSource);
  return new Uint8Array(mac, 0, BEACON_ID_BYTES);
}

export async function beaconIdHexFor(secret: Uint8Array, index: number): Promise<string> {
  return toHex(await beaconIdFor(secret, index));
}

export async function currentBeaconIdHex(secret: Uint8Array, unixSeconds: number, demoMode = false): Promise<string> {
  return beaconIdHexFor(secret, windowIndex(unixSeconds, windowSecondsFor(demoMode)));
}

// 0DA1 + 14 bajtów beaconId, zapis jak UUID wielkimi literami
export function beaconUuid(beaconIdHex: string): string {
  const hex = (UUID_PREFIX + beaconIdHex).toUpperCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// zwraca beaconIdHex albo null, gdy to nie nasz beacon
export function beaconIdFromUuid(uuid: string): string | null {
  const hex = uuid.replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return null;
  if (!hex.startsWith(UUID_PREFIX.toLowerCase())) return null;
  return hex.slice(4);
}

// Wszystkie beaconId z zakresu okien [od, do], liczone jednym kluczem
export async function beaconIdsForRange(
  secret: Uint8Array,
  fromSeconds: number,
  toSeconds: number,
  windowSeconds: number,
): Promise<string[]> {
  const key = await hmacKey(secret);
  const first = windowIndex(fromSeconds, windowSeconds);
  const last = windowIndex(toSeconds, windowSeconds);
  const jobs: Promise<Uint8Array>[] = [];
  for (let i = first; i <= last; i++) jobs.push(beaconIdWithKey(key, i));
  return (await Promise.all(jobs)).map(toHex);
}

// Hashe, które rodzina szuka w bazie: od now − 48 h do now + 1 okno.
// Zawsze okna 900 s, a przy demoMode dodatkowo 30 s.
export async function candidateBeaconIds(secret: Uint8Array, nowSeconds: number, demoMode = false): Promise<string[]> {
  const sizes = demoMode ? [WINDOW_SECONDS, DEMO_WINDOW_SECONDS] : [WINDOW_SECONDS];
  const all: string[] = [];
  for (const size of sizes) {
    const ids = await beaconIdsForRange(secret, nowSeconds - MATCH_HISTORY_SECONDS, nowSeconds + size, size);
    all.push(...ids);
  }
  return all;
}
