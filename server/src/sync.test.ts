import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACKED_TYPE, packBody, unpackBody, type PullResponse, type PushResponse, type SyncEvent } from '@moai/shared';
import { buildApp } from './app';
import { openDb } from './db';

const setup = () => buildApp(openDb(':memory:'));

let n = 0;
// hlc podajemy jako czas w ms, reszta znacznika jest stała
function ev(ms: number, fields: Record<string, unknown>, extra: Partial<SyncEvent> = {}): SyncEvent {
  n += 1;
  return {
    id: `ev-${n}`,
    entity: 'resource',
    entityId: 'agregat-1',
    op: 'update',
    fields,
    hlc: `${String(ms).padStart(13, '0')}-0000-devA`,
    deviceId: 'devA',
    channel: 'online',
    ...extra,
  } as SyncEvent;
}

async function push(app: Awaited<ReturnType<typeof setup>>, events: unknown[]) {
  const res = await app.inject({ method: 'POST', url: '/sync/push', payload: { deviceId: 'devA', events } });
  return { status: res.statusCode, body: res.json() as PushResponse };
}

async function pull(app: Awaited<ReturnType<typeof setup>>, query: string) {
  const res = await app.inject({ method: 'GET', url: `/sync/pull?${query}` });
  return { status: res.statusCode, body: res.json() as PullResponse };
}

test('push zapisuje zdarzenia, pull zwraca je z kolejnymi seq', async () => {
  const app = await setup();
  const { body } = await push(app, [ev(1000, { status: 'available' }), ev(2000, { level: 80 })]);
  assert.equal(body.accepted.length, 2);
  assert.equal(body.cursor, 2);

  const p = await pull(app, 'since=0');
  assert.deepEqual(p.body.events.map((e) => e.seq), [1, 2]);
  assert.equal(p.body.cursor, 2);
  assert.equal(p.body.hasMore, false);
});

test('to samo zdarzenie wysłane dwa razy nie dubluje się (idempotencja)', async () => {
  const app = await setup();
  const e = ev(1000, { status: 'available' });
  await push(app, [e]);
  const again = await push(app, [e]); // ta sama paczka przez QR i przez sieć
  assert.deepEqual(again.body.accepted, [e.id]);
  assert.equal(again.body.cursor, 1);
  assert.equal((await pull(app, 'since=0')).body.events.length, 1);
});

test('pull zwraca tylko deltę od kursora i stronicuje', async () => {
  const app = await setup();
  await push(app, [1, 2, 3, 4, 5].map((i) => ev(i * 1000, { level: i })));

  const first = await pull(app, 'since=0&limit=2');
  assert.deepEqual(first.body.events.map((e) => e.seq), [1, 2]);
  assert.equal(first.body.hasMore, true);

  const next = await pull(app, `since=${first.body.cursor}&limit=10`);
  assert.deepEqual(next.body.events.map((e) => e.seq), [3, 4, 5]);
  assert.equal(next.body.hasMore, false);

  const empty = await pull(app, 'since=5');
  assert.deepEqual(
    { events: empty.body.events, cursor: empty.body.cursor, hasMore: empty.body.hasMore },
    { events: [], cursor: 5, hasMore: false },
  );
});

test('stan na serwerze: LWW per pole, niezależnie od kolejności przyjścia', async () => {
  const app = await setup();
  // nowsza zmiana statusu dociera przed starszą
  await push(app, [
    ev(3000, { status: 'limited' }),
    ev(1000, { status: 'available', level: 90 }),
    ev(2000, { level: 40 }),
  ]);
  const state = (await app.inject({ method: 'GET', url: '/state' })).json();
  const res = state.resource[0];
  assert.equal(res.status, 'limited'); // hlc 3000 wygrywa z 1000
  assert.equal(res.level, 40); // hlc 2000 wygrywa z 1000; inne pole się nie kasuje
});

test('błędne zdarzenie jest odrzucone z powodem, reszta paczki przechodzi', async () => {
  const app = await setup();
  const ok = ev(1000, { status: 'available' });
  const bad = { ...ev(2000, {}), hlc: 'wczoraj' };
  const { body } = await push(app, [ok, bad]);
  assert.deepEqual(body.accepted, [ok.id]);
  assert.equal(body.rejected[0].id, bad.id);
  assert.match(body.rejected[0].reason, /HLC/);
});

test('kanał z QR zostaje zachowany, brak kanału = online', async () => {
  const app = await setup();
  const viaQr = ev(1000, { status: 'available' }, { channel: 'qr' });
  const noChannel = { ...ev(2000, { level: 50 }), channel: undefined };
  await push(app, [viaQr, noChannel]);
  const { body } = await pull(app, 'since=0');
  assert.deepEqual(body.events.map((e) => e.channel), ['qr', 'online']);
});

test('meldunek „jestem bezpieczny” z tego samego telefonu nadpisuje poprzedni', async () => {
  const app = await setup();
  const first = ev(1000, { people: 2, location: null }, { entity: 'checkin', entityId: 'devA', op: 'create' });
  const later = ev(2000, { people: 3, location: { lat: 52.25, lng: 21.03 } }, { entity: 'checkin', entityId: 'devA', op: 'create' });
  const { body } = await push(app, [first, later]);
  assert.equal(body.accepted.length, 2);
  const snapshot = await app.inject({ method: 'GET', url: '/state' });
  const checkins = (snapshot.json() as { checkin: { id: string; people: number }[] }).checkin;
  assert.deepEqual(checkins.map((c) => [c.id, c.people]), [['devA', 3]]);
});

test('złe zapytania dostają 400', async () => {
  const app = await setup();
  assert.equal((await pull(app, 'since=-1')).status, 400);
  assert.equal((await pull(app, 'since=abc')).status, 400);
  const res = await app.inject({ method: 'POST', url: '/sync/push', payload: { events: 'nie' } });
  assert.equal(res.statusCode, 400);
});

test('paczki MessagePack + deflate w obie strony, JSON dalej działa', async () => {
  const app = await setup();
  const events = [ev(1000, { status: 'available' }), ev(2000, { level: 80 })];

  const pushed = await app.inject({
    method: 'POST',
    url: '/sync/push',
    headers: { 'content-type': PACKED_TYPE, accept: PACKED_TYPE },
    payload: Buffer.from(packBody({ deviceId: 'devA', events })),
  });
  assert.equal(pushed.statusCode, 200);
  assert.ok(pushed.headers['content-type']?.toString().startsWith(PACKED_TYPE));
  assert.equal(unpackBody<PushResponse>(pushed.rawPayload).accepted.length, 2);

  const packed = await app.inject({ method: 'GET', url: '/sync/pull?since=0', headers: { accept: PACKED_TYPE } });
  const json = await app.inject({ method: 'GET', url: '/sync/pull?since=0' });
  assert.deepEqual(unpackBody<PullResponse>(packed.rawPayload).events, (json.json() as PullResponse).events);
});

test('uszkodzona paczka to 400, nie awaria serwera', async () => {
  const app = await setup();
  const res = await app.inject({
    method: 'POST',
    url: '/sync/push',
    headers: { 'content-type': PACKED_TYPE },
    payload: Buffer.from('to nie jest paczka'),
  });
  assert.equal(res.statusCode, 400);
});
