import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedEvents, type DemoResetResponse, type PullResponse } from '@moai/shared';
import { buildApp } from './app';
import { openDb } from './db';

async function pull(app: Awaited<ReturnType<typeof buildApp>>, since = 0) {
  const res = await app.inject({ method: 'GET', url: `/sync/pull?since=${since}&limit=1000` });
  return res.json() as PullResponse;
}

test('nowa baza ma własne dbId i resetAt = null', async () => {
  const a = await pull(await buildApp(openDb(':memory:')));
  const b = await pull(await buildApp(openDb(':memory:')));
  assert.ok(a.dbId);
  assert.notEqual(a.dbId, b.dbId);
  assert.equal(a.resetAt, null);
});

test('reset czyści dziennik, wgrywa scenariusz od seq 1 i zmienia dbId', async () => {
  const app = await buildApp(openDb(':memory:'));
  const before = await pull(app);
  await app.inject({
    method: 'POST',
    url: '/sync/push',
    payload: {
      deviceId: 'devA',
      events: [{
        id: 'ev-1', entity: 'report', entityId: 'r-1', op: 'create', fields: { note: 'stare' },
        hlc: '0000000001000-0000-devA', deviceId: 'devA', channel: 'online',
      }],
    },
  });

  const res = await app.inject({ method: 'POST', url: '/demo/reset' });
  const body = res.json() as DemoResetResponse;
  const after = await pull(app);

  assert.equal(body.events, seedEvents().length);
  assert.equal(after.events.length, seedEvents().length);
  assert.equal(after.events[0].seq, 1);
  assert.ok(after.events.every((e) => e.id.startsWith('seed:')));
  assert.equal(after.dbId, body.dbId);
  assert.notEqual(after.dbId, before.dbId);
  assert.ok(after.resetAt);
});
