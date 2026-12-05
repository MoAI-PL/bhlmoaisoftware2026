import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Report } from '../types';
import { seedScenario } from '../seed/scenario';
import { clusterReports, dedupReports, textSimilarity } from './dedup';

const NOW = Date.UTC(2026, 11, 5, 17, 0);
const { reports } = seedScenario(NOW);

const groupOf = (incidents: ReturnType<typeof dedupReports>, reportId: string) =>
  incidents.find((i) => i.reportIds.includes(reportId))!;

test('scenariusz: 20 zgłoszeń → 10 incydentów', () => {
  const incidents = dedupReports(reports);
  assert.equal(incidents.length, 10);
  assert.equal(groupOf(incidents, 'rep-a1').reportIds.length, 5);
  assert.equal(groupOf(incidents, 'rep-b1').reportIds.length, 3);
  assert.equal(groupOf(incidents, 'rep-c1').reportIds.length, 2);
  assert.equal(groupOf(incidents, 'rep-e1').reportIds.length, 3);
});

test('brak wody 400 m dalej to osobny incydent', () => {
  const incidents = dedupReports(reports);
  assert.notEqual(groupOf(incidents, 'rep-f1').id, groupOf(incidents, 'rep-a1').id);
});

test('wynik nie zależy od kolejności zgłoszeń', () => {
  const ids = (rs: Report[]) => dedupReports(rs).map((i) => i.reportIds.join(',')).sort();
  assert.deepEqual(ids([...reports].reverse()), ids(reports));
});

test('różna kategoria albo za duży odstęp czasu nie łączy', () => {
  const a = reports.find((r) => r.id === 'rep-a1')!;
  const otherCategory = { ...a, id: 'x1', category: 'power' as const };
  const muchLater = { ...a, id: 'x2', createdAt: a.createdAt + 2 * 60 * 60_000 };
  assert.equal(clusterReports([a, otherCategory, muchLater]).length, 3);
});

test('podobny opis łączy zgłoszenia nieco dalej niż promień', () => {
  const base = reports.find((r) => r.id === 'rep-d1')!;
  // ok. 220 m na północ
  const farSameText = { ...base, id: 'x1', location: { lat: base.location.lat + 0.002, lng: base.location.lng } };
  const farOtherText = { ...farSameText, id: 'x2', note: 'Słup przewrócony' };
  assert.equal(clusterReports([base, farSameText]).length, 1);
  assert.equal(clusterReports([base, farOtherText]).length, 2);
});

test('istniejący incydent zachowuje id, status i ekipę', () => {
  const before = dedupReports(reports.filter((r) => r.id !== 'rep-a5'));
  const a = groupOf(before, 'rep-a1');
  const dispatched = { ...a, status: 'dispatched' as const, teamId: 'team-log-1' };

  const after = dedupReports(reports, [dispatched]);
  const a2 = groupOf(after, 'rep-a5');
  assert.equal(a2.id, a.id);
  assert.equal(a2.status, 'dispatched');
  assert.equal(a2.teamId, 'team-log-1');
  assert.equal(a2.reportIds.length, 5);
});

test('podobieństwo tekstu ignoruje wielkość liter i polskie znaki', () => {
  assert.equal(textSimilarity('Brak WODY', 'brak wody'), 1);
  assert.ok(textSimilarity('Zalana piwnica', 'zalana piwnica w bloku') > 0.5);
  assert.equal(textSimilarity('', 'cokolwiek'), 0);
});
