import { DEMO_WINDOW_SECONDS, WINDOW_SECONDS, beaconIdsForRange } from './beacon.ts';

export const RESCUE_WINDOWS = 24; // 6 h po 900 s
export const RESCUE_WINDOWS_DEMO = 61; // 30 min po 30 s, więcej nie zmieści się w QR

// Token ratownika: hashe z ostatnich okien kończących się na endSeconds.
// Ratownik nie dostaje sekretu, więc nie policzy hashy spoza tego zakresu.
export async function rescueTokens(secret: Uint8Array, endSeconds: number, demoMode = false): Promise<string[]> {
  const windowSeconds = demoMode ? DEMO_WINDOW_SECONDS : WINDOW_SECONDS;
  const count = demoMode ? RESCUE_WINDOWS_DEMO : RESCUE_WINDOWS;
  const from = endSeconds - (count - 1) * windowSeconds;
  return beaconIdsForRange(secret, from, endSeconds, windowSeconds);
}
