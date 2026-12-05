import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedScenario } from '../seed/scenario';
import { dedupReports } from './dedup';
import { scoreIncidents } from './credibility';

const NOW = Date.UTC(2026, 11, 5, 17, 0);
const { reports, votes } = seedScenario(NOW);
const incidents = dedupReports(reports);
const scores = scoreIncidents(incidents, reports, votes);

const scoreOf = (reportId: string) => {
  const inc = incidents.find((i) => i.reportIds.includes(reportId))!;
  return scores.find((s) => s.incidentId === inc.id)!;
};

test('wynik mieści się w 0–100, a rozpiska sumuje się do wyniku (przed obcięciem)', () => {
  for (const s of scores) {
    assert.ok(s.credibility >= 0 && s.credibility <= 100);
    const sum = s.breakdown.reduce((acc, l) => acc + l.points, 0);
    assert.equal(s.credibility, Math.max(0, Math.min(100, sum)));
  }
});

test('wiele niezależnych źródeł z potwierdzeniami jest wiarygodne', () => {
  assert.ok(scoreOf('rep-a1').credibility >= 90);
  assert.ok(scoreOf('rep-b1').credibility >= 80);
  assert.equal(scoreOf('rep-a1').suspicious, false);
});

test('fałszywki z jednego telefonu są podejrzane', () => {
  for (const id of ['rep-c1', 'rep-j1']) {
    const s = scoreOf(id);
    assert.equal(s.suspicious, true, id);
    assert.ok(s.credibility < 20, id);
    assert.ok(s.breakdown.some((l) => l.label.startsWith('Nadawca ma zaprzeczone')), id);
  }
  assert.ok(scoreOf('rep-c1').breakdown.some((l) => l.label.startsWith('Ten sam nadawca')));
});

test('pojedyncze, niezaprzeczone zgłoszenie nie jest podejrzane', () => {
  const s = scoreOf('rep-h1');
  assert.equal(s.credibility, 40);
  assert.equal(s.suspicious, false);
});

test('priorytet: zagrożenie życia na górze, fałszywy alarm na końcu', () => {
  const sorted = [...scores].sort((a, b) => b.priority - a.priority);
  const rank = (id: string) => sorted.indexOf(scoreOf(id));
  assert.equal(rank('rep-b1'), 0);
  assert.ok(rank('rep-a1') < rank('rep-d1'));
  assert.ok(rank('rep-a1') < rank('rep-d1'));
  assert.equal(scoreOf('rep-j1').priority, 0);
});

test('głos zgłaszającego na własne zgłoszenie się nie liczy', () => {
  const h1 = reports.find((r) => r.id === 'rep-h1')!;
  const selfVote = { id: 'v-self', reportId: h1.id, verdict: 'confirm' as const, voterId: h1.reporterId, createdAt: NOW, location: h1.location };
  const [s] = scoreIncidents([incidents.find((i) => i.reportIds.includes(h1.id))!], reports, [selfVote]);
  assert.equal(s.credibility, 40);
});
