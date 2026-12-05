import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedScenario } from '../seed/scenario';
import type { Incident } from '../types';
import { NEXT_STATUSES, suggestTeams } from './dispatch';

const { teams } = seedScenario(Date.now());

const incident = (category: Incident['category']): Incident => ({
  id: 'inc-1',
  category,
  location: { lat: 52.2516, lng: 21.0427 },
  reportIds: [],
  status: 'reported',
  teamId: null,
  createdAt: 0,
  updatedAt: 0,
});

test('pomoc medyczna: najpierw wolny zespół medyczny, zajęty P2 pominięty', () => {
  const list = suggestTeams(incident('medical'), teams);
  assert.equal(list[0].team.id, 'team-med-1');
  assert.equal(list[0].matches, true);
  assert.ok(!list.some((s) => s.team.id === 'team-med-2'));
});

test('brak wody: logistyka od najbliższej', () => {
  const list = suggestTeams(incident('water'), teams).filter((s) => s.matches);
  assert.ok(list.length >= 2 && list.every((s) => s.team.kind === 'logistics'));
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].distanceM <= list[i].distanceM);
});

test('rozwiązany albo odrzucony incydent można tylko otworzyć ponownie', () => {
  assert.deepEqual(NEXT_STATUSES.resolved, ['reported']);
  assert.deepEqual(NEXT_STATUSES.rejected, ['reported']);
  assert.ok(!NEXT_STATUSES.dispatched.includes('rejected'));
});
