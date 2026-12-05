import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Reassembler,
  batchQr,
  decodeMessage,
  decodeQr,
  encodeMessage,
  encodeQr,
  makeBatches,
  makeDigest,
  makeSighting,
  mergeSightings,
  personQr,
  readHeader,
  rescueQr,
  splitIntoFrames,
  utf8,
} from '../src/index.ts';
import type { Sighting } from '../src/index.ts';

const NOW = 1765012345;

async function many(count: number, beacon = '7621ed8d6c1d2aa69034c73af0e7'): Promise<Sighting[]> {
  const out: Sighting[] = [];
  for (let i = 0; i < count; i++) {
    out.push(await makeSighting({ beaconIdHex: beacon, seenAt: NOW - i * 60, lat: 52.25, lon: 21.03, accuracyM: 8, rssi: -65 }));
  }
  return out;
}

test('digest: maks. 200 najnowszych, bez wygasłych', async () => {
  const list = await many(250);
  const digest = makeDigest(list, NOW);
  assert.equal(digest.ids.length, 200);
  assert.equal(digest.ids[0], list[0].id);
  assert.equal(makeDigest(list, NOW + 48 * 3600 - 60 * 5).ids.length, 5);
});

test('batch: tylko brakujące, hops + 1, po 50, bez hops >= 10', async () => {
  const list = await many(120);
  list[0] = { ...list[0], hops: 10 };
  list[1] = { ...list[1], hops: 9 };
  const theirs = list.slice(100).map((s) => s.id);
  const batches = makeBatches(list, theirs, NOW);
  assert.deepEqual(batches.map((b) => b.sightings.length), [50, 49]);
  const sent = batches.flatMap((b) => b.sightings);
  assert.equal(sent.find((s) => s.id === list[1].id)!.hops, 10);
  assert.ok(!sent.some((s) => s.id === list[0].id));
  assert.equal(list[2].hops, 0, 'oryginał nie może się zmienić');
});

test('batch: maks. 200 najnowszych, a przy pełnym digest nic starszego niż jego najstarszy znany wpis', async () => {
  const list = await many(450);
  // druga strona nie ma nic z naszych wpisów: wysyłamy 200 najnowszych
  const none = makeBatches(list, [], NOW).flatMap((b) => b.sightings);
  assert.equal(none.length, 200);
  assert.equal(none[0].id, list[0].id);

  // obie strony mają te same 450 wpisów: pełny digest to 200 najnowszych, a starszych nie odsyłamy
  const same = makeBatches(list, makeDigest(list, NOW).ids, NOW);
  assert.equal(same.length, 0);

  // druga strona ma 400 starszych, brakuje jej 50 najnowszych
  const theirs = makeDigest(list.slice(50), NOW).ids;
  const sent = makeBatches(list, theirs, NOW).flatMap((b) => b.sightings);
  assert.deepEqual(sent.map((s) => s.id), list.slice(0, 50).map((s) => s.id));
});

test('pełna wymiana A ↔ B kończy się tym samym zbiorem', async () => {
  const a = new Map((await many(30, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaa')).map((s) => [s.id, s]));
  const b = new Map((await many(20, 'bbbbbbbbbbbbbbbbbbbbbbbbbbbb')).map((s) => [s.id, s]));
  const fromA = makeBatches(a.values(), makeDigest(b.values(), NOW).ids, NOW);
  const fromB = makeBatches(b.values(), makeDigest(a.values(), NOW).ids, NOW);

  for (const msg of fromA) {
    const decoded = decodeMessage(encodeMessage(msg));
    assert.equal(decoded?.type, 'batch');
    if (decoded?.type === 'batch') mergeSightings(b, decoded.sightings, NOW);
  }
  for (const msg of fromB) mergeSightings(a, msg.sightings, NOW);

  assert.equal(a.size, 50);
  assert.deepEqual([...a.keys()].sort(), [...b.keys()].sort());
  assert.ok([...b.values()].filter((s) => s.beaconIdHex.startsWith('a')).every((s) => s.hops === 1));
});

test('dekodowanie wiadomości odrzuca śmieci', () => {
  assert.deepEqual(decodeMessage('{"type":"done"}'), { type: 'done' });
  assert.deepEqual(decodeMessage('{"type":"digest","ids":["1af299df6e62e834"]}'), { type: 'digest', ids: ['1af299df6e62e834'] });
  assert.equal(decodeMessage('{"type":"digest","ids":["xyz"]}'), null);
  assert.equal(decodeMessage('{"type":"hello"}'), null);
  assert.equal(decodeMessage('nie json'), null);
  assert.equal(decodeMessage('null'), null);
});

test('ramki BLE: dzielenie i składanie, także w złej kolejności', () => {
  const payload = utf8(JSON.stringify({ type: 'digest', ids: Array(40).fill('1af299df6e62e834') }));
  const frames = splitIntoFrames(3, payload, 20);
  assert.equal(frames.length, Math.ceil(payload.length / 14));
  assert.deepEqual(readHeader(frames.at(-1)!), { msgId: 3, last: true, index: frames.length - 1, count: frames.length });
  assert.equal(readHeader(frames[0])!.last, false);

  const r = new Reassembler();
  const shuffled = [...frames].reverse();
  let out: Uint8Array | null = null;
  for (const f of shuffled) out = r.push(f, 1000);
  assert.deepEqual(out, payload);
  assert.equal(r.pendingCount, 0);
});

test('ramki BLE: niepełna wiadomość wypada po 10 s', () => {
  const frames = splitIntoFrames(9, utf8('x'.repeat(100)), 30);
  const r = new Reassembler();
  r.push(frames[0], 0);
  assert.equal(r.pendingCount, 1);
  r.dropStale(10_001);
  assert.equal(r.pendingCount, 0);
  assert.equal(r.push(frames[1], 10_002), null);
});

test('pusta wiadomość to jedna ramka', () => {
  const frames = splitIntoFrames(1, new Uint8Array(0), 20);
  assert.equal(frames.length, 1);
  assert.deepEqual(new Reassembler().push(frames[0], 0), new Uint8Array(0));
});

test('kody QR', async () => {
  const secret = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8';
  assert.deepEqual(decodeQr(encodeQr(personQr('Ania', secret))), { v: 1, type: 'person', name: 'Ania', secret });
  assert.equal(decodeQr('{"v":1,"type":"person","name":"Ania","secret":"AAEC"}'), null);
  assert.equal(decodeQr('{"v":2,"type":"person","name":"Ania","secret":"' + secret + '"}'), null);

  const rescue = rescueQr('Ania (szukana)', 1765065600, ['7621ed8d6c1d2aa69034c73af0e7']);
  assert.deepEqual(decodeQr(encodeQr(rescue)), rescue);
  assert.equal(decodeQr('{"v":1,"type":"rescue","label":"x","expiresAt":1,"tokens":["zz"]}'), null);

  assert.equal(batchQr(await many(15)).sightings.length, 10);
  assert.equal(decodeQr(encodeQr(batchQr(await many(3))))?.type, 'batch');
  assert.equal(decodeQr('https://example.com'), null);
});
