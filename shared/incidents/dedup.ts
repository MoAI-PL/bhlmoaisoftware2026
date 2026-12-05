// Deduplikacja: wiele zgłoszeń o tym samym zdarzeniu → jeden incydent.
//
// Dwa zgłoszenia uznajemy za to samo zdarzenie, gdy mają tę samą kategorię,
// różnią się czasem o mniej niż DEDUP_WINDOW_MS i leżą blisko siebie:
// - do DEDUP_RADIUS_M zawsze,
// - do 2 × DEDUP_RADIUS_M, jeśli opisy są podobne (ludzie podają adres z dokładnością do bloku).
// Połączenia są przechodnie (A~B i B~C → A, B, C razem), więc wynik nie zależy
// od kolejności, w jakiej zgłoszenia dotarły. Każde urządzenie liczy to samo.
import { DEDUP_RADIUS_M, DEDUP_WINDOW_MS, type Id, type Incident, type Report } from '../types';
import { centroid, distanceM } from '../geo';

export const TEXT_SIMILARITY_MIN = 0.3;

export function isSameEvent(a: Report, b: Report): boolean {
  if (a.category !== b.category) return false;
  if (Math.abs(a.createdAt - b.createdAt) > DEDUP_WINDOW_MS) return false;
  const d = distanceM(a.location, b.location);
  if (d <= DEDUP_RADIUS_M) return true;
  return d <= 2 * DEDUP_RADIUS_M && textSimilarity(a.note, b.note) >= TEXT_SIMILARITY_MIN;
}

/** Grupy zgłoszeń, każda posortowana od najstarszego. */
export function clusterReports(reports: Report[]): Report[][] {
  const sorted = [...reports].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));

  // Union-find: parent[i] wskazuje na przedstawiciela grupy.
  const parent = sorted.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));

  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      // posortowane po czasie: dalej są już tylko późniejsze zgłoszenia
      if (sorted[j].createdAt - sorted[i].createdAt > DEDUP_WINDOW_MS) break;
      if (isSameEvent(sorted[i], sorted[j])) parent[find(j)] = find(i);
    }
  }

  const groups = new Map<number, Report[]>();
  sorted.forEach((r, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), r]);
  });
  return [...groups.values()];
}

/**
 * Incydenty z aktualnych zgłoszeń. Jeśli grupa zawiera zgłoszenie z istniejącego
 * incydentu, zachowujemy jego id, status i ekipę (decyzje sztabu nie znikają).
 * Nowy incydent dostaje id od najstarszego zgłoszenia, więc jest takie samo na każdym urządzeniu.
 */
export function dedupReports(reports: Report[], existing: Incident[] = []): Incident[] {
  const incidentOfReport = new Map<Id, Incident>();
  for (const inc of existing) for (const rid of inc.reportIds) incidentOfReport.set(rid, inc);

  return clusterReports(reports).map((group) => {
    const known = group.map((r) => incidentOfReport.get(r.id)).find(Boolean);
    const first = group[0];
    const last = group[group.length - 1];
    return {
      id: known?.id ?? `inc-${first.id}`,
      category: first.category,
      location: centroid(group.map((r) => r.location)),
      reportIds: group.map((r) => r.id),
      status: known?.status ?? 'reported',
      teamId: known?.teamId ?? null,
      createdAt: first.createdAt,
      updatedAt: Math.max(last.createdAt, known?.updatedAt ?? 0),
    };
  });
}

/** Podobieństwo opisów 0–1 (Jaccard na słowach, bez polskich znaków i krótkich słów). */
export function textSimilarity(a: string, b: string): number {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let common = 0;
  for (const t of ta) if (tb.has(t)) common++;
  return common / (ta.size + tb.size - common);
}

function tokens(text: string): Set<string> {
  const plain = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
  return new Set(plain.split(/[^a-z0-9]+/).filter((w) => w.length >= 3));
}
