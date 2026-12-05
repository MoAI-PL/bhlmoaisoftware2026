import { useState } from 'react';
import {
  NEXT_STATUSES,
  TEAM_KIND_LABEL,
  suggestTeams,
  type Incident,
  type IncidentStatus,
  type Team,
} from '@moai/shared';
import { Icon } from '../components/Icon';
import { setIncidentStatus } from './dispatch';

const SUGGESTED_TEAMS = 3;

const ACTIONS: Partial<Record<IncidentStatus, { label: string; className: string }>> = {
  verified: { label: 'Potwierdź', className: 'btn' },
  resolved: { label: 'Rozwiązane', className: 'btn btn--primary' },
  rejected: { label: 'Odrzuć: fałszywy alarm', className: 'btn' },
  reported: { label: 'Otwórz ponownie', className: 'btn' },
};

export function DispatchPanel({ incident, teams }: { incident: Incident; teams: Team[] }) {
  const [busy, setBusy] = useState(false);
  const next = NEXT_STATUSES[incident.status];
  const assigned = teams.find((t) => t.id === incident.teamId);
  const suggestions = next.includes('dispatched') ? suggestTeams(incident, teams).slice(0, SUGGESTED_TEAMS) : [];

  async function act(status: IncidentStatus, teamId?: string) {
    setBusy(true);
    try {
      await setIncidentStatus(incident, status, teamId);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card dispatch" aria-label="Dyspozycja">
      {assigned && (
        <p className="dispatch__team">
          <Icon name="truck" /> {assigned.name}
        </p>
      )}

      {next.includes('dispatched') && (
        <div className="dispatch__teams">
          <h3>Wyślij ekipę</h3>
          {suggestions.length === 0 && <p className="muted">Brak wolnych ekip.</p>}
          {suggestions.map(({ team, distanceM, matches }) => (
            <button
              key={team.id}
              type="button"
              className={matches ? 'btn btn--primary' : 'btn'}
              disabled={busy}
              onClick={() => act('dispatched', team.id)}
            >
              <Icon name={TEAM_KIND_LABEL[team.kind].icon} />
              <span className="dispatch__team-name">{team.name}</span>
              <span>{formatDistance(distanceM)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="row dispatch__actions">
        {next.map((status) => {
          const action = ACTIONS[status];
          if (!action) return null;
          return (
            <button key={status} type="button" className={action.className} disabled={busy} onClick={() => act(status)}>
              {action.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function formatDistance(m: number): string {
  return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
