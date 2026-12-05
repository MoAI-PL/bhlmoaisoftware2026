import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Outage, Patient, Team, Visit } from '../types';
import { minutesLeft, patientQueue, patientState, suggestRescue, verdict, travelMin } from './battery';

const NOW = 1_800_000_000_000;
const MIN = 60_000;

const patient = (id: string, extra: Partial<Patient> = {}): Patient => ({
  id,
  name: id,
  address: '',
  location: { lat: 52.255, lng: 21.035 },
  access: '',
  device: 'oxygen',
  batteryMin: 120,
  backupMin: 0,
  powerOffAt: null,
  batteryPct: null,
  batteryAt: null,
  urgent: false,
  lastSeenAt: NOW,
  registeredAt: NOW - 1000 * MIN,
  ...extra,
});

const outage: Outage = {
  id: 'o1',
  name: 'Praga',
  center: { lat: 52.255, lng: 21.035 },
  radiusM: 2000,
  startedAt: NOW - 90 * MIN,
  endedAt: null,
};

test('czas liczony od zgaśnięcia prądu, z zapasem butli', () => {
  const p = patient('a', { powerOffAt: NOW - 30 * MIN, backupMin: 60 });
  assert.equal(minutesLeft(p, NOW), 150);
});

test('odczyt baterii z wyświetlacza wygrywa z liczeniem od zgaśnięcia', () => {
  const p = patient('a', { powerOffAt: NOW - 30 * MIN, batteryPct: 25, batteryAt: NOW - 10 * MIN });
  assert.equal(minutesLeft(p, NOW), 20);
});

test('prąd jest: brak odliczania', () => {
  assert.equal(minutesLeft(patient('a'), NOW), null);
});

test('kto się nie odezwał, a jest w obszarze blackoutu, ma szacunek od początku awarii', () => {
  const s = patientState(patient('a', { lastSeenAt: NOW - 200 * MIN }), [], [outage], NOW);
  assert.equal(s.power, 'assumed_off');
  assert.equal(s.minutesLeft, 30);
  assert.equal(s.silent, true);
  const far = patient('b', { location: { lat: 52.3, lng: 21.2 } });
  assert.equal(patientState(far, [], [outage], NOW).power, 'on');
});

test('kolejka: pilne, potem najmniej czasu, na końcu zabezpieczeni i ci z prądem', () => {
  const visits: Visit[] = [
    { id: 'v1', patientId: 'safe', teamId: 't', status: 'done', bring: [], etaAt: NOW, outcome: 'powered', createdAt: NOW, updatedAt: NOW },
  ];
  const queue = patientQueue(
    [
      patient('prad', { location: { lat: 53, lng: 22 } }),
      patient('safe', { powerOffAt: NOW - 110 * MIN }),
      patient('duzo', { powerOffAt: NOW - 10 * MIN }),
      patient('malo', { powerOffAt: NOW - 100 * MIN }),
      patient('pilne', { powerOffAt: NOW - 5 * MIN, urgent: true }),
    ],
    visits,
    [outage],
    NOW,
  );
  assert.deepEqual(queue.map((s) => s.patient.id), ['pilne', 'malo', 'duzo', 'safe', 'prad']);
});

test('zdąży, na styk, nie zdąży', () => {
  assert.equal(verdict(10, 60), 'ok');
  assert.equal(verdict(50, 60), 'tight');
  assert.equal(verdict(70, 60), 'late');
  assert.equal(verdict(70, null), 'ok');
});

test('ekipa ze sprzętem idzie przed bliższą bez sprzętu', () => {
  const p = patient('a', { powerOffAt: NOW - 60 * MIN });
  const near: Team = { id: 'near', name: 'blisko', kind: 'volunteers', status: 'available', location: p.location, members: 2 };
  const far: Team = {
    id: 'far',
    name: 'z butlą',
    kind: 'medical',
    status: 'available',
    location: { lat: 52.265, lng: 21.035 },
    members: 2,
    supplies: ['oxygen', 'battery'],
  };
  const busy: Team = { ...far, id: 'busy', status: 'busy' };
  const s = suggestRescue(patientState(p, [], [], NOW), [near, far, busy]);
  assert.deepEqual(s.map((x) => x.team.id), ['far', 'near']);
  assert.equal(s[1].etaMin, travelMin(p.location, p.location));
});
