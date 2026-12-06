import { candidateBeaconIds, secretFromBase64Url } from './beacon.ts';
import { distanceFromRssi, distanceLabel, PERSON_STATUS_TEXT } from './sighting.ts';
import type { Sighting } from './sighting.ts';

export const NO_SIGNAL_TEXT = 'Brak sygnału w siatce (nie znaleziono nie znaczy zaginęła)';

export interface MeProfile {
  displayName: string;
  secretBase64: string;
  demoMode: boolean;
}

export interface FollowedPerson {
  id: string;
  name: string;
  secretBase64?: string;
  rescueTokens?: string[];
  expiresAt?: number;
}

// Zbiór hashy, po których rozpoznajemy daną osobę
export async function personBeaconIds(person: FollowedPerson, nowSeconds: number, demoMode = false): Promise<Set<string>> {
  const ids = new Set<string>();
  if (person.secretBase64) {
    for (const id of await candidateBeaconIds(secretFromBase64Url(person.secretBase64), nowSeconds, demoMode)) ids.add(id);
  }
  const tokensValid = person.expiresAt === undefined || person.expiresAt > nowSeconds;
  if (person.rescueTokens && tokensValid) {
    for (const id of person.rescueTokens) ids.add(id);
  }
  return ids;
}

// Najświeższy ślad osoby. Przy tym samym czasie wygrywa mniej skoków.
export function latestSighting(ids: Set<string>, sightings: Iterable<Sighting>): Sighting | null {
  let best: Sighting | null = null;
  for (const s of sightings) {
    if (!ids.has(s.beaconIdHex)) continue;
    if (!best || s.seenAt > best.seenAt || (s.seenAt === best.seenAt && s.hops < best.hops)) best = s;
  }
  return best;
}

export function hopsLabel(hops: number): string {
  if (hops === 0) return 'bezpośrednio';
  if (hops === 1) return '1 skok';
  const last = hops % 10;
  const lastTwo = hops % 100;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${hops} skoki`;
  return `${hops} skoków`;
}

export function agoLabel(seconds: number): string {
  if (seconds < 60) return 'przed chwilą';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min temu`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${minutes % 60} min temu`;
}

// np. „Widziano 12 min temu, ok. 15 m (1 skok)”, forma neutralna, bo bliskim może być każdy
export function statusText(sighting: Sighting | null, nowSeconds: number): string {
  if (!sighting) return NO_SIGNAL_TEXT;
  const ago = agoLabel(Math.max(0, nowSeconds - sighting.seenAt));
  if (sighting.status) return `${PERSON_STATUS_TEXT[sighting.status]}, ${ago} (${hopsLabel(sighting.hops)})`;
  const distance = distanceLabel(distanceFromRssi(sighting.rssi));
  return `Widziano ${ago}, ${distance} (${hopsLabel(sighting.hops)})`;
}
