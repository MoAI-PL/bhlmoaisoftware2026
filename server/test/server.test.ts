import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { candidateBeaconIds, fromHex, makeSighting } from '../../shared/src/index.ts';
import type { Sighting } from '../../shared/src/index.ts';
import { createApp } from '../src/app.ts';
import { SightingDb } from '../src/db.ts';

const NOW = 1765012345;
const SECRET = fromHex('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f');

let clock = NOW;
const db = new SightingDb();
const server = createApp({ db, now: () => clock });
let base = '';

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
  db.close();
});

async function post(path: string, body: unknown) {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

async function sighting(beaconIdHex: string, seenAt: number, hops = 1): Promise<Sighting> {
  return makeSighting({ beaconIdHex, seenAt, lat: 52.2547, lon: 21.0367, accuracyM: 10, rssi: -62, hops });
}

test('przechodzień wysyła ślady, rodzina znajduje je po swoich hashach', async () => {
  const ania = [...(await candidateBeaconIds(SECRET, NOW))];
  const own = await sighting(ania.at(-2)!, NOW - 120);
  const stranger = await sighting('aaaaaaaaaaaaaaaaaaaaaaaaaaaa', NOW - 60);

  const up = await post('/sightings', { sightings: [own, stranger] });
  assert.equal(up.status, 200);
  assert.deepEqual(up.body, { saved: 2, duplicates: 0, rejected: 0 });

  const found = await post('/lookup', { beaconIds: ania });
  assert.equal(found.status, 200);
  assert.deepEqual(found.body.sightings, [own]);
});

test('duplikat: zostaje wersja z mniejszą liczbą skoków', async () => {
  const beacon = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbb';
  const far = await sighting(beacon, NOW - 30, 4);
  assert.deepEqual((await post('/sightings', { sightings: [far] })).body, { saved: 1, duplicates: 0, rejected: 0 });
  assert.deepEqual((await post('/sightings', { sightings: [{ ...far, hops: 6 }] })).body, { saved: 0, duplicates: 1, rejected: 0 });
  assert.deepEqual((await post('/sightings', { sightings: [{ ...far, hops: 2 }] })).body, { saved: 1, duplicates: 0, rejected: 0 });

  const found = await post('/lookup', { beaconIds: [beacon] });
  assert.equal((found.body.sightings as Sighting[])[0].hops, 2);
});

test('złe wpisy są odrzucane, a nadmiarowe pola nie trafiają do bazy', async () => {
  const beacon = 'cccccccccccccccccccccccccccc';
  const ok = await sighting(beacon, NOW - 10);
  const res = await post('/sightings', {
    sightings: [{ ...ok, name: 'Ania' }, { ...ok, id: 'zle' }, { ...ok, hops: 11 }, { ...ok, seenAt: NOW + 3600 }, 'tekst'],
  });
  assert.deepEqual(res.body, { saved: 1, duplicates: 0, rejected: 4 });
  const stored = (await post('/lookup', { beaconIds: [beacon] })).body.sightings as Record<string, unknown>[];
  assert.equal('name' in stored[0], false);
});

test('wygasłe wpisy znikają', async () => {
  const beacon = 'dddddddddddddddddddddddddddd';
  await post('/sightings', { sightings: [await sighting(beacon, NOW - 100)] });
  clock = NOW + 48 * 3600;
  assert.deepEqual((await post('/lookup', { beaconIds: [beacon] })).body.sightings, []);
  assert.ok(db.prune(clock) >= 1);
  clock = NOW;
});

test('limity i błędy', async () => {
  assert.equal((await post('/lookup', { beaconIds: Array(6001).fill('aaaaaaaaaaaaaaaaaaaaaaaaaaaa') })).status, 413);
  assert.equal((await post('/lookup', { beaconIds: Array(6000).fill('aaaaaaaaaaaaaaaaaaaaaaaaaaaa') })).status, 200);
  assert.equal((await post('/lookup', { beaconIds: ['ZZ'] })).status, 400);
  assert.equal((await post('/lookup', {})).status, 400);
  assert.equal((await post('/sightings', 'nie json')).status, 400);
  assert.equal((await post('/sightings', { sightings: Array(1001).fill({}) })).status, 413);
  assert.equal((await post('/nic', {})).status, 404);

  const health = await fetch(base + '/');
  assert.equal(health.status, 200);
  assert.equal(((await health.json()) as { ok: boolean }).ok, true);
});

test('status od samej osoby trafia do skrzynki i wraca do rodziny', async () => {
  const beacon = 'dddddddddddddddddddddddddddd';
  const ok = await makeSighting({ beaconIdHex: beacon, seenAt: NOW - 20, lat: 52.25, lon: 21.03, accuracyM: 8, rssi: -40, hops: 1, status: 'ok' });
  assert.deepEqual((await post('/sightings', { sightings: [ok, { ...ok, id: 'eeeeeeeeeeeeeeee', status: 'xyz' }] })).body, {
    saved: 1,
    duplicates: 0,
    rejected: 1,
  });
  const found = (await post('/lookup', { beaconIds: [beacon] })).body.sightings as Sighting[];
  assert.deepEqual(found, [ok]);
});
