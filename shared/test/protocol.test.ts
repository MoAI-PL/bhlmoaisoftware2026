import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSecret, beaconIdAt, newSighting } from '../src/crypto';
import { batches, digestIds, distanceFromRssi, distanceLabel, MAX_HOPS, mergeSightings, missingFor, type Sighting } from '../src/protocol';

const NOW = 1765012345;

async function sighting(minutesAgo: number, hops = 0): Promise<Sighting> {
  const s = await newSighting({
    beaconIdHex: await beaconIdAt(generateSecret(), NOW),
    seenAt: NOW - minutesAgo * 60,
    lat: 52.2555,
    lon: 21.0345,
    accuracyM: 10,
    rssi: -60,
  });
  return { ...s, hops };
}

test('wymiana A ↔ B: każdy dostaje to, czego nie miał, z podbitym licznikiem skoków', async () => {
  const a = new Map<string, Sighting>();
  const b = new Map<string, Sighting>();
  const onlyA = await sighting(5);
  const onlyB = await sighting(3, 2);
  const both = await sighting(1);
  mergeSightings(a, [onlyA, both], NOW);
  mergeSightings(b, [onlyB, both], NOW);

  const toB = missingFor(a, digestIds(b, NOW), NOW);
  const toA = missingFor(b, digestIds(a, NOW), NOW);
  assert.deepEqual(toB.map((s) => s.id), [onlyA.id]);
  assert.equal(toB[0].hops, 1);
  assert.equal(toA[0].hops, 3);

  assert.equal(mergeSightings(b, toB, NOW), 1);
  assert.equal(mergeSightings(a, toA, NOW), 1);
  assert.equal(a.size, 3);
  assert.equal(b.size, 3);
});

test('przy powtórce zostaje wpis z mniejszą liczbą skoków', async () => {
  const store = new Map<string, Sighting>();
  const s = await sighting(2, 4);
  mergeSightings(store, [s], NOW);
  assert.equal(mergeSightings(store, [{ ...s, hops: 1 }], NOW), 0);
  assert.equal(store.get(s.id)!.hops, 1);
  mergeSightings(store, [{ ...s, hops: 6 }], NOW);
  assert.equal(store.get(s.id)!.hops, 1);
});

test('wpisy wygasłe, z przyszłości, z za dużą liczbą skoków albo zepsute są odrzucane', async () => {
  const store = new Map<string, Sighting>();
  const ok = await sighting(1);
  const bad: Sighting[] = [
    { ...ok, id: 'aaaaaaaaaaaaaaa1', expiresAt: NOW - 1 },
    { ...ok, id: 'aaaaaaaaaaaaaaa2', seenAt: NOW + 3600 },
    { ...ok, id: 'aaaaaaaaaaaaaaa3', hops: MAX_HOPS + 1 },
    { ...ok, id: 'aaaaaaaaaaaaaaa4', beaconIdHex: 'xyz' },
    { ...ok, id: 'aaaaaaaaaaaaaaa5', lat: 123 },
  ];
  assert.equal(mergeSightings(store, bad, NOW), 0);
});

test('wpis z MAX_HOPS skokami nie idzie dalej', async () => {
  const store = new Map<string, Sighting>();
  mergeSightings(store, [await sighting(1, MAX_HOPS)], NOW);
  assert.equal(missingFor(store, [], NOW).length, 0);
});

test('digest ma najwyżej 200 najnowszych, batch po 50', async () => {
  const store = new Map<string, Sighting>();
  const many = await Promise.all(Array.from({ length: 230 }, (_, i) => sighting(i)));
  mergeSightings(store, many, NOW);
  const ids = digestIds(store, NOW);
  assert.equal(ids.length, 200);
  assert.equal(ids[0], many[0].id);
  assert.deepEqual(batches(many).map((m) => (m.type === 'batch' ? m.sightings.length : 0)), [50, 50, 50, 50, 30]);
});

test('odległość z RSSI i etykiety', () => {
  assert.equal(Math.round(distanceFromRssi(-59)), 1);
  assert.equal(distanceLabel(distanceFromRssi(-55)), '< 2 m');
  assert.equal(distanceLabel(distanceFromRssi(-75)), 'ok. 5 m');
  assert.equal(distanceLabel(distanceFromRssi(-100)), '> 30 m');
});
