// Ekran „Dwie wersje, wybierz”: pokazuje się nad każdym ekranem, gdy dwie osoby
// niezależnie zmieniły to samo pole krytyczne (stan punktu, zapas, status incydentu, ekipa).
import {
  INCIDENT_STATUS_LABEL,
  parseHlc,
  RESOURCE_STATUS_LABEL,
  type FieldConflict,
  type IncidentStatus,
  type ResourceStatus,
} from '@moai/shared';
import { useConflicts, useEntity } from '../db/hooks';
import { getDeviceIdSync, resolveConflict } from '../db/local';
import { Icon } from './Icon';

const FIELD_LABEL: Record<string, string> = {
  status: 'stan',
  level: 'zapas',
  teamId: 'przypisana ekipa',
};

export function ConflictPrompt() {
  const conflicts = useConflicts();
  if (conflicts.length === 0) return null;
  // po jednym naraz, najstarszy pierwszy
  const conflict = [...conflicts].sort((a, b) => a.detectedAt - b.detectedAt)[0];
  return <ConflictCard key={conflict.id} conflict={conflict} more={conflicts.length - 1} />;
}

function ConflictCard({ conflict: c, more }: { conflict: FieldConflict; more: number }) {
  const name = useEntityName(c);
  const field = FIELD_LABEL[c.field] ?? c.field;

  return (
    <section className="conflict" role="alertdialog" aria-labelledby="conflict-title">
      <div className="page stack">
        <h2 id="conflict-title" className="row">
          <Icon name="triangle-alert" />
          Dwie wersje, wybierz właściwą
        </h2>
        <p>
          <strong>{name}</strong>: {field} zmieniono w tym samym czasie na dwóch telefonach.
        </p>
        <div className="conflict__options">
          <VersionButton conflict={c} side="local" />
          <VersionButton conflict={c} side="remote" />
        </div>
        {more > 0 && <p className="muted">Po tym czeka jeszcze: {more}</p>}
      </div>
    </section>
  );
}

function VersionButton({ conflict: c, side }: { conflict: FieldConflict; side: 'local' | 'remote' }) {
  const version = c[side];
  const team = useEntity('team', c.field === 'teamId' ? (version.value as string | null) : null);
  const mine = version.deviceId === getDeviceIdSync();
  const time = new Date(parseHlc(version.hlc).ms).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });

  return (
    <button type="button" className="btn btn--block conflict__option" onClick={() => resolveConflict(c, version.value)}>
      <span className="conflict__value">{team ? team.name : formatValue(c, version.value)}</span>
      <span className="conflict__who">
        {mine ? 'Twoja zmiana' : 'Zmiana z innego telefonu'}, {time}
      </span>
    </button>
  );
}

function formatValue(c: FieldConflict, value: unknown): string {
  if (value === null || value === undefined) return c.field === 'teamId' ? 'bez ekipy' : 'brak';
  if (c.field === 'level') return `${value}%`;
  if (c.entity === 'resource' && c.field === 'status') return RESOURCE_STATUS_LABEL[value as ResourceStatus].label;
  if (c.entity === 'incident' && c.field === 'status') return INCIDENT_STATUS_LABEL[value as IncidentStatus].label;
  return String(value);
}

function useEntityName(c: FieldConflict): string {
  const resource = useEntity('resource', c.entity === 'resource' ? c.entityId : null);
  if (resource) return resource.name;
  return c.entity === 'incident' ? 'Incydent' : 'Punkt';
}
