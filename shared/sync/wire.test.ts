import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedEvents } from '../seed/scenario';
import { jsonSize, packBody, unpackBody } from './wire';

test('paczka wraca w tej samej postaci', () => {
  const events = seedEvents(Date.UTC(2026, 11, 5, 17, 0));
  assert.deepEqual(unpackBody(packBody({ deviceId: 'devA', events })), { deviceId: 'devA', events });
});

test('scenariusz demo jest co najmniej 3 razy mniejszy niż w JSON', () => {
  const events = seedEvents(Date.UTC(2026, 11, 5, 17, 0));
  const packed = packBody(events).length;
  const json = jsonSize(events);
  assert.ok(packed * 3 < json, `${packed} B vs ${json} B`);
});
