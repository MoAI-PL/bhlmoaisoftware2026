// Decyzja sztabu to zwykła zmiana encji: zdarzenie → baza lokalna → outbox → serwer → wszyscy.
// Incydent liczony z deduplikacji istnieje tylko w pamięci, więc przy pierwszej decyzji go zapisujemy.
import type { Id, Incident, IncidentStatus } from '@moai/shared';
import { db } from '../db/db';
import { createEntity, updateEntity } from '../db/local';

export async function setIncidentStatus(incident: Incident, status: IncidentStatus, teamId: Id | null = null) {
  const assigned = status === 'dispatched' ? teamId : status === 'reported' ? null : incident.teamId;
  const fields = {
    status,
    teamId: assigned,
    reportIds: incident.reportIds,
    location: incident.location,
    updatedAt: Date.now(),
  };

  if (await db.incident.get(incident.id)) await updateEntity('incident', incident.id, fields);
  else await createEntity('incident', { ...incident, ...fields });

  // Ekipa jest zajęta, dopóki incydent nie zostanie zamknięty.
  if (status === 'dispatched' && teamId) await updateEntity('team', teamId, { status: 'busy' });
  if (status !== 'dispatched' && incident.teamId) await updateEntity('team', incident.teamId, { status: 'available' });
}
