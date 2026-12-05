// Zegar HLC (docs/data-model.md §3). Funkcje są czyste, stan zegara trzyma wywołujący
// (w aplikacji: tabela meta w IndexedDB).
import type { Hlc, Id, Millis } from './types';

export interface HlcState {
  ms: Millis;
  counter: number;
}

export const HLC_ZERO: HlcState = { ms: 0, counter: 0 };

const MAX_COUNTER = 0xffff;

export function formatHlc(s: HlcState, deviceId: Id): Hlc {
  return `${String(s.ms).padStart(13, '0')}-${s.counter.toString(16).padStart(4, '0')}-${deviceId}`;
}

export function parseHlc(hlc: Hlc): HlcState & { deviceId: Id } {
  const [ms, counter, ...rest] = hlc.split('-');
  // deviceId to UUID z myślnikami, więc sklejamy resztę z powrotem
  return { ms: Number(ms), counter: parseInt(counter, 16), deviceId: rest.join('-') };
}

/** Zmiana lokalna: nowy ms zeruje licznik, ten sam ms go podbija. */
export function tickHlc(last: HlcState, now: Millis): HlcState {
  if (now > last.ms) return { ms: now, counter: 0 };
  return bump(last.ms, last.counter + 1);
}

/** Odbiór cudzego znacznika: wynik jest większy od naszego i od odebranego, nawet gdy zegar telefonu się spóźnia. */
export function receiveHlc(last: HlcState, remote: Hlc, now: Millis): HlcState {
  const r = parseHlc(remote);
  const ms = Math.max(now, last.ms, r.ms);
  if (ms === last.ms && ms === r.ms) return bump(ms, Math.max(last.counter, r.counter) + 1);
  if (ms === last.ms) return bump(ms, last.counter + 1);
  if (ms === r.ms) return bump(ms, r.counter + 1);
  return { ms, counter: 0 };
}

/** Licznik ma 4 cyfry hex; po przepełnieniu przesuwamy czas o 1 ms. */
function bump(ms: Millis, counter: number): HlcState {
  return counter > MAX_COUNTER ? { ms: ms + 1, counter: 0 } : { ms, counter };
}
