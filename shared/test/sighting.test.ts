import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NO_SIGNAL_TEXT,
  distanceFromRssi,
  distanceLabel,
  hopsLabel,
  latestSighting,
  makeSighting,
  mergeSightings,
  personBeaconIds,
  pruneSightings,
  sightingProblem,
  statusText,
} from '../src/index.ts';
import type { Sighting } from '../src/index.ts';
import { currentBeaconIdHex, randomSecret, secretToBase64Url } from '../src/index.ts';

const NOW = 1765012345;
const BEACON = '7621ed8d6c1d2aa69034c73af0e7';

function base(overrides: Partial<Parameters<typeof makeSighting>[0]> = {}) {
  return makeSighting({ beaconIdHex: BEACON, seenAt: NOW - 30, lat: 52.2555, lon: 21.0345, accuracyM: 10, rssi: -60, ...overrides });
}

test('ten sam beacon w tej samej minucie ma to samo id', async () => {
  const a = await base({ seenAt: 1765012345 });
  const b = await base({ seenAt: 1765012379, rssi: -80 });
  const c = await base({ seenAt: 1765012380 });
  assert.equal(a.id, b.id);
  assert.notEqual(a.id, c.id);
  assert.equal(a.expiresAt, a.seenAt + 48 * 3600);
});

test('walidacja odrzuca złe wpisy', async () => {
  const ok = await base();
  assert.equal(sightingProblem(ok, NOW), null);
  assert.equal(sightingProblem({ ...ok, expiresAt: NOW - 1 }, NOW), 'wpis wygasł');
  assert.equal(sightingProblem({ ...ok, seenAt: NOW - 49 * 3600, expiresAt: NOW + 10 }, NOW), 'wpis wygasł');
  assert.equal(sightingProblem({ ...ok, seenAt: NOW + 301 }, NOW), 'czas z przyszłości');
  assert.equal(sightingProblem({ ...ok, seenAt: NOW + 299 }, NOW), null);
  assert.equal(sightingProblem({ ...ok, hops: 11 }, NOW), 'zła liczba skoków');
  assert.equal(sightingProblem({ ...ok, hops: 10 }, NOW), null);
  assert.equal(sightingProblem({ ...ok, beaconIdHex: 'ZZ21ed8d6c1d2aa69034c73af0e7' }, NOW), 'zły format beaconIdHex');
  assert.equal(sightingProblem({ ...ok, id: 'abc' }, NOW), 'zły format id');
  assert.equal(sightingProblem({ ...ok, lat: 91 }, NOW), 'współrzędne spoza zakresu');
  assert.equal(sightingProblem({ ...ok, lon: -181 }, NOW), 'współrzędne spoza zakresu');
  assert.equal(sightingProblem({ ...ok, rssi: 'mocny' }, NOW), 'brak liczby w polu rssi');
  assert.equal(sightingProblem(null, NOW), 'to nie jest obiekt');
});

test('scalanie: duplikat z mniejszym hops wygrywa, większy jest pomijany', async () => {
  const store = new Map<string, Sighting>();
  const far = await base({ hops: 3 });
  let result = mergeSightings(store, [far], NOW);
  assert.equal(result.added.length, 1);

  result = mergeSightings(store, [{ ...far, hops: 5 }], NOW);
  assert.equal(result.added.length + result.improved.length, 0);
  assert.equal(store.get(far.id)!.hops, 3);

  result = mergeSightings(store, [{ ...far, hops: 1 }, { ...far, hops: 99 }], NOW);
  assert.equal(result.improved.length, 1);
  assert.equal(result.rejected.length, 1);
  assert.equal(store.get(far.id)!.hops, 1);
});

test('scalanie zapisuje tylko pola protokołu', async () => {
  const store = new Map<string, Sighting>();
  const s = await base();
  mergeSightings(store, [{ ...s, name: 'Ania' }], NOW);
  assert.equal('name' in store.get(s.id)!, false);
});

test('czyszczenie: wygasłe znikają, limit wyrzuca najstarsze', async () => {
  const store = new Map<string, Sighting>();
  for (let i = 0; i < 6; i++) {
    const s = await base({ seenAt: NOW - i * 60 });
    store.set(s.id, s);
  }
  const removed = pruneSightings(store, NOW + 48 * 3600 - 150, 3);
  // dwa najstarsze wygasły, z pozostałych czterech limit wyrzuca jeden
  assert.equal(removed, 3);
  assert.deepEqual([...store.values()].map((s) => NOW - s.seenAt).sort((a, b) => a - b), [0, 60, 120]);
});

test('odległość z RSSI i etykiety', () => {
  assert.equal(distanceFromRssi(-59), 1);
  assert.ok(Math.abs(distanceFromRssi(-84) - 10) < 1e-9);
  assert.equal(distanceLabel(1.9), '< 2 m');
  assert.equal(distanceLabel(10), 'ok. 5 m');
  assert.equal(distanceLabel(30), 'ok. 15 m');
  assert.equal(distanceLabel(30.1), '> 30 m');
});

test('status bliskiego', async () => {
  assert.equal(statusText(null, NOW), NO_SIGNAL_TEXT);
  const s = await base({ seenAt: NOW - 12 * 60 - 5, rssi: -90, hops: 1 });
  assert.equal(statusText(s, NOW), 'Widziano 12 min temu, ok. 15 m (1 skok)');
  assert.equal(statusText({ ...s, seenAt: NOW - 10, rssi: -55, hops: 0 }, NOW), 'Widziano przed chwilą, < 2 m (bezpośrednio)');
  assert.deepEqual([2, 4, 5, 12, 22].map(hopsLabel), ['2 skoki', '4 skoki', '5 skoków', '12 skoków', '22 skoki']);
});

test('najświeższy ślad osoby', async () => {
  const old = await base({ seenAt: NOW - 600, hops: 0 });
  const fresh = await base({ seenAt: NOW - 60, hops: 2 });
  const freshCloser = { ...fresh, hops: 1 };
  const other = await base({ beaconIdHex: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaa', seenAt: NOW });
  const ids = new Set([BEACON]);
  assert.equal(latestSighting(ids, [old, fresh, freshCloser, other]), freshCloser);
  assert.equal(latestSighting(new Set(['bbbbbbbbbbbbbbbbbbbbbbbbbbbb']), [old, other]), null);
});

test('status od samej osoby: osobne id, walidacja, scalanie i tekst', async () => {
  const seen = await base({ seenAt: NOW - 30 });
  const help = await base({ seenAt: NOW - 30, rssi: -40, status: 'help' });
  assert.notEqual(help.id, seen.id);
  assert.equal(help.status, 'help');
  assert.equal('status' in seen, false);
  assert.equal(sightingProblem(help, NOW), null);
  assert.equal(sightingProblem({ ...help, status: 'zaginęła' }, NOW), 'nieznany status');

  const store = new Map<string, Sighting>();
  const merged = mergeSightings(store, [help, seen], NOW);
  assert.equal(merged.added.length, 2);
  assert.equal(store.get(help.id)?.status, 'help');
  assert.equal(statusText({ ...help, hops: 2 }, NOW), 'Prosi o pomoc, przed chwilą (2 skoki)');
});

test('rozpoznawanie osoby: sekret, tryb demo i token ratownika', async () => {
  const secret = randomSecret();
  const person = { id: 'p1', name: 'Kamila', secretBase64: secretToBase64Url(secret) };
  const demoId = await currentBeaconIdHex(secret, NOW, true);
  const normalId = await currentBeaconIdHex(secret, NOW, false);
  // rodzina w trybie demo zna oba rodzaje hashy, bez trybu demo tylko 15-minutowe
  assert.ok((await personBeaconIds(person, NOW, true)).has(demoId));
  assert.ok((await personBeaconIds(person, NOW, true)).has(normalId));
  assert.equal((await personBeaconIds(person, NOW, false)).has(demoId), false);

  const rescue = { id: 'p2', name: 'Kamila', rescueTokens: [BEACON], expiresAt: NOW + 60 };
  assert.ok((await personBeaconIds(rescue, NOW)).has(BEACON));
  assert.equal((await personBeaconIds(rescue, NOW + 61)).has(BEACON), false);
});
