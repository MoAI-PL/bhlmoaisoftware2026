// Dyspozycja (T23): co sztab może zrobić z incydentem i którą ekipę wysłać.
//
// zgłoszone ──▶ potwierdzone ──▶ ekipa w drodze ──▶ rozwiązane
//     └──────────────┴──▶ odrzucone (fałszywy alarm)
import type { Incident, IncidentStatus, ReportCategory, Team, TeamKind } from '../types';
import { distanceM } from '../geo';

export const NEXT_STATUSES: Record<IncidentStatus, IncidentStatus[]> = {
  reported: ['verified', 'dispatched', 'rejected'],
  verified: ['dispatched', 'rejected'],
  dispatched: ['resolved'],
  // pomyłkę da się cofnąć
  resolved: ['reported'],
  rejected: ['reported'],
};

/** Jaka ekipa pasuje najlepiej do kategorii zgłoszenia. */
export const TEAM_FOR_CATEGORY: Record<ReportCategory, TeamKind> = {
  medical: 'medical',
  trapped: 'fire',
  fire: 'fire',
  flood: 'fire',
  water: 'logistics',
  power: 'logistics',
  blocked_road: 'logistics',
  other: 'volunteers',
};

export interface TeamSuggestion {
  team: Team;
  distanceM: number;
  /** rodzaj ekipy pasuje do kategorii incydentu */
  matches: boolean;
}

/**
 * Wolne ekipy dla incydentu: najpierw te od tej kategorii, potem najbliższe.
 * Zajęte i niedostępne pomijamy.
 */
export function suggestTeams(incident: Incident, teams: Team[]): TeamSuggestion[] {
  const wanted = TEAM_FOR_CATEGORY[incident.category];
  return teams
    .filter((team) => team.status === 'available')
    .map((team) => ({
      team,
      distanceM: Math.round(distanceM(team.location, incident.location)),
      matches: team.kind === wanted,
    }))
    .sort((a, b) => Number(b.matches) - Number(a.matches) || a.distanceM - b.distanceM);
}
