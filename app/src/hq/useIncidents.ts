// Incydenty sztabu liczone na bieżąco z bazy lokalnej: deduplikacja (T20) + wiarygodność (T21).
// Zapisane incydenty (status, ekipa z T23) są brane pod uwagę, żeby decyzje sztabu nie znikały.
import { useMemo } from 'react';
import { dedupReports, scoreIncidents, type Incident, type IncidentScore, type Report } from '@moai/shared';
import { useEntities } from '../db/hooks';

export interface ScoredIncident {
  incident: Incident;
  score: IncidentScore;
  reports: Report[];
}

export function useIncidents(): { items: ScoredIncident[]; reportCount: number } | undefined {
  const reports = useEntities('report');
  const votes = useEntities('vote');
  const stored = useEntities('incident');

  return useMemo(() => {
    if (!reports || !votes || !stored) return undefined;
    const incidents = dedupReports(reports, stored);
    const scores = new Map(scoreIncidents(incidents, reports, votes).map((s) => [s.incidentId, s]));
    const byId = new Map(reports.map((r) => [r.id, r]));

    const items = incidents
      .map((incident) => ({
        incident,
        score: scores.get(incident.id)!,
        reports: incident.reportIds.map((id) => byId.get(id)!),
      }))
      .sort((a, b) => b.score.priority - a.score.priority);

    return { items, reportCount: reports.length };
  }, [reports, votes, stored]);
}
