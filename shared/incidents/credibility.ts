// Wiarygodność incydentu 0–100 i priorytet na liście sztabu.
// Wynik zawsze ma rozpiskę punktów, żeby sztab widział, skąd się wziął.
// Wzory i uzasadnienie: docs/algorithms.md
import {
  REPORT_SEVERITY,
  SEVERITY_WEIGHT,
  type Id,
  type Incident,
  type IncidentScore,
  type Report,
  type Vote,
} from '../types';
import { distanceM } from '../geo';

export const SCORE = {
  base: 40,
  perExtraSource: 15,
  maxSources: 45,
  confirmNear: 12,
  confirmFar: 6,
  maxConfirms: 36,
  denyNear: -15,
  denyFar: -8,
  repeatedSender: -5,
  bigClaimOneSource: -10,
  badReputation: -10,
} as const;

/** Głos oddany bliżej niż tyle metrów od incydentu liczy się jako „z miejsca”. */
export const NEAR_VOTE_M = 300;
/** Tyle osób w jednym zgłoszeniu bez drugiego źródła budzi wątpliwości. */
export const BIG_CLAIM_PEOPLE = 30;
export const SUSPICIOUS_BELOW = 35;

type Line = { label: string; points: number };

export function scoreIncidents(incidents: Incident[], reports: Report[], votes: Vote[]): IncidentScore[] {
  const reportById = new Map(reports.map((r) => [r.id, r]));
  const deniedReporters = reportersWithDeniedReports(reports, votes);
  return incidents.map((inc) => {
    const own = inc.reportIds.map((id) => reportById.get(id)).filter((r): r is Report => r !== undefined);
    return scoreIncident(inc, own, votes, deniedReporters);
  });
}

function scoreIncident(inc: Incident, reports: Report[], allVotes: Vote[], deniedReporters: Map<Id, Set<Id>>): IncidentScore {
  const lines: Line[] = [{ label: 'Zgłoszenie od mieszkańca', points: SCORE.base }];

  const reporters = new Set(reports.map((r) => r.reporterId));
  const sources = reporters.size;
  if (sources > 1) {
    lines.push({
      label: `${sources} ${sources < 5 ? 'niezależne źródła' : 'niezależnych źródeł'}`,
      points: Math.min((sources - 1) * SCORE.perExtraSource, SCORE.maxSources),
    });
  }

  const repeats = reports.length - sources;
  if (repeats > 0) {
    lines.push({ label: `Ten sam nadawca zgłosił ${repeats + 1} razy`, points: repeats * SCORE.repeatedSender });
  }

  // Ostatni głos każdej osoby; głosy samych zgłaszających się nie liczą.
  const reportIds = new Set(reports.map((r) => r.id));
  const votes = latestVotePerVoter(allVotes.filter((v) => reportIds.has(v.reportId) && !reporters.has(v.voterId)));
  const near = (v: Vote) => v.location !== null && distanceM(v.location, inc.location) <= NEAR_VOTE_M;

  const confirms = votes.filter((v) => v.verdict === 'confirm');
  if (confirms.length > 0) {
    const pts = confirms.reduce((sum, v) => sum + (near(v) ? SCORE.confirmNear : SCORE.confirmFar), 0);
    lines.push({ label: `Potwierdzenia wolontariuszy: ${confirms.length}`, points: Math.min(pts, SCORE.maxConfirms) });
  }

  const denies = votes.filter((v) => v.verdict === 'deny');
  if (denies.length > 0) {
    const pts = denies.reduce((sum, v) => sum + (near(v) ? SCORE.denyNear : SCORE.denyFar), 0);
    lines.push({ label: `Zaprzeczenia: ${denies.length}`, points: pts });
  }

  const maxPeople = Math.max(...reports.map((r) => r.people));
  if (sources === 1 && confirms.length === 0 && maxPeople >= BIG_CLAIM_PEOPLE) {
    lines.push({ label: `${maxPeople} poszkodowanych, tylko jedno źródło`, points: SCORE.bigClaimOneSource });
  }

  // Reputacja: nadawca, którego zgłoszenie w innym incydencie zostało zaprzeczone.
  const doubtful = [...reporters].some((rid) =>
    [...(deniedReporters.get(rid) ?? [])].some((reportId) => !reportIds.has(reportId)),
  );
  if (doubtful) lines.push({ label: 'Nadawca ma zaprzeczone zgłoszenie gdzie indziej', points: SCORE.badReputation });

  const raw = lines.reduce((sum, l) => sum + l.points, 0);
  const credibility = Math.max(0, Math.min(100, raw));
  const suspicious = credibility < SUSPICIOUS_BELOW || denies.length > confirms.length;

  return {
    incidentId: inc.id,
    credibility,
    suspicious,
    priority: priority(inc, reports, credibility),
    breakdown: lines,
  };
}

/**
 * Priorytet = wiarygodność × (waga kategorii + skala + osoby narażone).
 * Waga kategorii dominuje: zagrożenie życia jednej osoby wyprzedza brak wody w bloku.
 */
export function priority(inc: Incident, reports: Report[], credibility: number): number {
  const weight = SEVERITY_WEIGHT[REPORT_SEVERITY[inc.category]] * 20;
  const people = Math.min(50, Math.max(...reports.map((r) => r.people)));
  const scale = (people / 50) * 15;
  const vulnerable = reports.some((r) => r.vulnerable) ? 10 : 0;
  return Math.round((credibility / 100) * (weight + scale + vulnerable));
}

function latestVotePerVoter(votes: Vote[]): Vote[] {
  const latest = new Map<Id, Vote>();
  for (const v of votes) {
    const prev = latest.get(v.voterId);
    if (!prev || v.createdAt > prev.createdAt) latest.set(v.voterId, v);
  }
  return [...latest.values()];
}

/** reporterId → zgłoszenia tej osoby, które mają więcej zaprzeczeń niż potwierdzeń. */
function reportersWithDeniedReports(reports: Report[], votes: Vote[]): Map<Id, Set<Id>> {
  const balance = new Map<Id, number>();
  for (const v of votes) balance.set(v.reportId, (balance.get(v.reportId) ?? 0) + (v.verdict === 'deny' ? 1 : -1));

  const out = new Map<Id, Set<Id>>();
  for (const r of reports) {
    if ((balance.get(r.id) ?? 0) > 0) out.set(r.reporterId, (out.get(r.reporterId) ?? new Set()).add(r.id));
  }
  return out;
}
