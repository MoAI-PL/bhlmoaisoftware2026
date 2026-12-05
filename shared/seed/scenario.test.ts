import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEDUP_RADIUS_M, DEDUP_WINDOW_MS, REPORT_NOTE_MAX } from '../types';
import { distanceM } from '../geo';
import { patientQueue } from '../patients/battery';
import { seedEvents, seedScenario } from './scenario';

const NOW = Date.UTC(2026, 11, 5, 17, 0);
const s = seedScenario(NOW);

// obszar mapy offline (docs/offline-map.md)
const inMapArea = ({ lat, lng }: { lat: number; lng: number }) =>
  lat > 52.243 && lat < 52.27 && lng > 21.015 && lng < 21.06;

test('liczby zgodne z opisem zadania', () => {
  assert.equal(s.resources.length, 30);
  assert.equal(s.reports.length, 20);
  assert.ok(s.teams.length >= 4);
});

test('id są unikalne', () => {
  const ids = [...s.resources, ...s.teams, ...s.reports, ...s.votes].map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('wszystko leży na obszarze mapy offline', () => {
  for (const e of [...s.resources, ...s.teams, ...s.reports]) assert.ok(inMapArea(e.location), e.id);
});

test('opisy zgłoszeń mieszczą się w SMS', () => {
  for (const r of s.reports) assert.ok(r.note.length <= REPORT_NOTE_MAX, r.id);
});

test('głosy dotyczą istniejących zgłoszeń', () => {
  const reportIds = new Set(s.reports.map((r) => r.id));
  for (const v of s.votes) assert.ok(reportIds.has(v.reportId), v.id);
});

test('klaster A to duplikaty, a F leży poza promieniem', () => {
  const a = s.reports.filter((r) => r.id.startsWith('rep-a'));
  for (const r of a) {
    assert.ok(distanceM(r.location, a[0].location) < DEDUP_RADIUS_M, r.id);
    assert.ok(Math.abs(r.createdAt - a[0].createdAt) < DEDUP_WINDOW_MS, r.id);
  }
  const f = s.reports.find((r) => r.id === 'rep-f1')!;
  assert.ok(distanceM(f.location, a[0].location) > DEDUP_RADIUS_M);
});

test('zdarzenia seed mają stałe id i rosnący HLC', () => {
  const ev = seedEvents(NOW);
  assert.equal(ev.length, s.resources.length + s.teams.length + s.reports.length + s.votes.length + s.checkins.length + s.outages.length + s.patients.length + s.visits.length);
  assert.deepEqual(seedEvents(NOW + 5000).map((e) => e.id), ev.map((e) => e.id));
  for (let i = 1; i < ev.length; i++) assert.ok(ev[i].hlc > ev[i - 1].hlc);
  for (const e of ev) assert.match(e.hlc, /^\d{13}-[0-9a-f]{4}-.+$/);
});

test('oddech: 12 osób na mapie, jedna poza blackoutem, kolejka zaczyna się od najpilniejszych', () => {
  assert.equal(s.patients.length, 12);
  for (const p of s.patients) assert.ok(inMapArea(p.location), p.id);
  const queue = patientQueue(s.patients, s.visits, s.outages, NOW);
  assert.equal(queue.filter((q) => q.power === 'on').length, 1);
  assert.equal(queue.filter((q) => q.power === 'assumed_off').length, 2);
  assert.deepEqual(queue.slice(0, 2).map((q) => q.patient.id), ['pat-halina', 'pat-kazimierz']);
  for (const v of s.visits) assert.ok(s.teams.some((t) => t.id === v.teamId), v.id);
});
