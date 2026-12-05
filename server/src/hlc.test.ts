import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatHlc, parseHlc, receiveHlc, tickHlc, HLC_ZERO } from '@moai/shared';

test('format i parsowanie są odwrotne, także dla deviceId z myślnikami', () => {
  const id = '7f3a9c-1234-abcd';
  const hlc = formatHlc({ ms: 1764936000000, counter: 3 }, id);
  assert.equal(hlc, '1764936000000-0003-7f3a9c-1234-abcd');
  assert.deepEqual(parseHlc(hlc), { ms: 1764936000000, counter: 3, deviceId: id });
});

test('tick: nowy czas zeruje licznik, ten sam czas podbija licznik', () => {
  const a = tickHlc(HLC_ZERO, 1000);
  assert.deepEqual(a, { ms: 1000, counter: 0 });
  assert.deepEqual(tickHlc(a, 1000), { ms: 1000, counter: 1 });
  // Zegar cofnął się (np. zmiana strefy): nadal idziemy do przodu.
  assert.deepEqual(tickHlc(a, 500), { ms: 1000, counter: 1 });
});

test('receive: wynik jest większy od lokalnego i od odebranego znacznika', () => {
  const local = { ms: 1000, counter: 2 };
  const remote = formatHlc({ ms: 5000, counter: 7 }, 'devB');
  const next = receiveHlc(local, remote, 2000);
  assert.deepEqual(next, { ms: 5000, counter: 8 });
  assert.ok(formatHlc(next, 'devA') > remote);
  assert.ok(formatHlc(next, 'devA') > formatHlc(local, 'devA'));
});

test('znaczniki porównywane jako napisy zachowują kolejność czasu', () => {
  const older = formatHlc({ ms: 999, counter: 15 }, 'z');
  const newer = formatHlc({ ms: 1000, counter: 0 }, 'a');
  assert.ok(older < newer);
});

test('przepełnienie licznika przesuwa czas o 1 ms', () => {
  assert.deepEqual(tickHlc({ ms: 1000, counter: 0xffff }, 1000), { ms: 1001, counter: 0 });
});
