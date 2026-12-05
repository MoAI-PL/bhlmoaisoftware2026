import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceM } from '../geo';
import { SILENCE_AFTER_MS, silentCells, type Signal } from './silence';

const NOW = 1_800_000_000_000;
const HOUR = 60 * 60 * 1000;
const at = (lat: number, lng: number, hoursAgo: number, people = 1): Signal => ({
  location: { lat, lng },
  at: NOW - hoursAgo * HOUR,
  people,
});

test('kwadrat bez świeżego sygnału jest cichy, ze świeżym nie', () => {
  const cells = silentCells([at(52.2500, 21.0300, 3), at(52.2600, 21.0400, 0.5)], NOW);
  assert.equal(cells.length, 1);
  assert.equal(cells[0].lastSignal, NOW - 3 * HOUR);
});

test('jeden świeży sygnał wystarczy, żeby kwadrat nie był cichy', () => {
  const cells = silentCells([at(52.2500, 21.0300, 5), at(52.25001, 21.03001, 0.1)], NOW);
  assert.equal(cells.length, 0);
});

test('granica czasu: dokładnie SILENCE_AFTER_MS temu to już cisza', () => {
  const signal = { location: { lat: 52.25, lng: 21.03 }, at: NOW - SILENCE_AFTER_MS, people: 1 };
  assert.equal(silentCells([signal], NOW).length, 1);
});

test('liczy sygnały i osoby z kwadratu, najdłużej milczące są pierwsze', () => {
  const cells = silentCells(
    [at(52.2500, 21.0300, 3, 4), at(52.25005, 21.03005, 2.5, 2), at(52.2600, 21.0400, 6, 1)],
    NOW,
  );
  assert.deepEqual(
    cells.map((c) => [c.signals, c.people]),
    [
      [1, 1],
      [2, 6],
    ],
  );
});

test('kwadrat ma ok. 150 m boku i zawiera swoje sygnały', () => {
  const [cell] = silentCells([at(52.2555, 21.0345, 3)], NOW);
  const [[s, w], [n, e]] = cell.bounds;
  assert.ok(s <= 52.2555 && 52.2555 < n && w <= 21.0345 && 21.0345 < e);
  const height = distanceM({ lat: s, lng: w }, { lat: n, lng: w });
  const width = distanceM({ lat: s, lng: w }, { lat: s, lng: e });
  assert.ok(Math.abs(height - 150) < 2, `wysokość ${height}`);
  assert.ok(Math.abs(width - 150) < 2, `szerokość ${width}`);
});

test('sam dawno sprawdzony punkt nie robi ciszy, ale świeże sprawdzenie ją przerywa', () => {
  assert.equal(silentCells([at(52.2500, 21.0300, 5, 0)], NOW).length, 0);
  assert.equal(silentCells([at(52.2500, 21.0300, 5, 3), at(52.25001, 21.03001, 0.2, 0)], NOW).length, 0);
});
