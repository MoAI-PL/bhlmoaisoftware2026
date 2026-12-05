// Mieszkaniec widzi, co dzieje się z jego zgłoszeniami („Pomoc w drodze”),
// i może potwierdzić albo zaprzeczyć zgłoszeniom innych w pobliżu, co zasila wiarygodność (T21).
import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  distanceM,
  INCIDENT_STATUS_LABEL,
  REPORT_CATEGORY_LABEL,
  type GeoPoint,
  type Id,
  type Report,
  type Team,
  type Vote,
} from '@moai/shared';
import { Icon } from '../components/Icon';
import { db } from '../db/db';
import { useEntities } from '../db/hooks';
import { createEntity, getDeviceId } from '../db/local';
import { useIncidents, type ScoredIncident } from '../hq/useIncidents';
import { DEMO_CENTER } from '../map/useBaseMap';
import { useNow } from '../useNow';
import './resident.css';

const NEARBY_MAX = 5;
const NEARBY_WINDOW_MS = 60 * 60_000;

export function MyReportsScreen() {
  const [me, setMe] = useState<Id | null>(null);
  useEffect(() => {
    void getDeviceId().then(setMe);
  }, []);

  const reports = useEntities('report');
  const votes = useEntities('vote');
  const teams = useEntities('team');
  const incidents = useIncidents();
  const queued = useLiveQuery(async () => new Set((await db.outbox.toArray()).map((e) => e.entityId)), [], new Set<Id>());
  const now = useNow(30_000);

  const mine = useMemo(
    () => (reports ?? []).filter((r) => r.reporterId === me).sort((a, b) => b.createdAt - a.createdAt),
    [reports, me],
  );

  if (!reports || !votes || !teams || !incidents || !me) return <main className="page">Wczytuję…</main>;

  // Nie znamy pozycji w tle (prywatność), więc „w pobliżu” liczymy od miejsca ostatniego zgłoszenia.
  const here: GeoPoint = mine[0]?.location ?? L.latLng(DEMO_CENTER);
  const votedOn = new Set(votes.filter((v) => v.voterId === me).map((v) => v.reportId));
  const nearby = reports
    .filter((r) => r.reporterId !== me && !votedOn.has(r.id) && now - r.createdAt < NEARBY_WINDOW_MS)
    .map((r) => ({ report: r, distance: distanceM(here, r.location) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, NEARBY_MAX);

  return (
    <main className="page stack">
      <header className="row app-header">
        <h1>Moje zgłoszenia</h1>
        <a className="btn" href="#">
          Wróć
        </a>
      </header>

      {mine.length === 0 ? (
        <p className="muted">Nie masz jeszcze zgłoszeń z tego telefonu.</p>
      ) : (
        <ul className="stack resident-list">
          {mine.map((r) => (
            <MyReport key={r.id} report={r} queued={queued.has(r.id)} incident={findIncident(incidents.items, r.id)} teams={teams} />
          ))}
        </ul>
      )}

      <section className="stack" aria-labelledby="nearby-title">
        <h2 id="nearby-title">Zgłoszenia w pobliżu</h2>
        <p className="muted">Widzisz to na miejscu? Twoja odpowiedź pomaga sztabowi odsiać fałszywe alarmy.</p>
        {nearby.length === 0 ? (
          <p className="muted">Nic do sprawdzenia w pobliżu.</p>
        ) : (
          <ul className="stack resident-list">
            {nearby.map(({ report, distance }) => (
              <NearbyReport key={report.id} report={report} distance={distance} voterId={me} here={mine[0]?.location ?? null} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

interface MyReportProps {
  report: Report;
  queued: boolean;
  incident: ScoredIncident | undefined;
  teams: Team[];
}

function MyReport({ report: r, queued, incident, teams }: MyReportProps) {
  const cat = REPORT_CATEGORY_LABEL[r.category];
  const team = teams.find((t) => t.id === incident?.incident.teamId);
  const status = incident ? INCIDENT_STATUS_LABEL[incident.incident.status] : null;
  const time = new Date(r.createdAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });

  return (
    <li className="card stack">
      <span className="row">
        <Icon name={cat.icon} />
        <strong>{cat.label}</strong>
        <span className="muted">{time}</span>
      </span>
      {queued ? (
        <span className="badge badge--unknown">
          <Icon name="clock" />
          W telefonie, wyślemy, gdy wróci zasięg
        </span>
      ) : status ? (
        <span className={`badge badge--${status.variant}`}>
          <Icon name={status.icon} />
          {status.forResident}
          {incident?.incident.status === 'dispatched' && team && `: ${team.name}`}
        </span>
      ) : (
        <span className="badge badge--unknown">
          <Icon name="circle-check" />
          Dotarło do sztabu
        </span>
      )}
    </li>
  );
}

function NearbyReport({ report: r, distance, voterId, here }: { report: Report; distance: number; voterId: Id; here: GeoPoint | null }) {
  const cat = REPORT_CATEGORY_LABEL[r.category];

  return (
    <li className="card stack">
      <span className="row">
        <Icon name={cat.icon} />
        <strong>{cat.label}</strong>
        <span className="muted">{formatDistance(distance)}</span>
      </span>
      {r.note && <span>„{r.note}”</span>}
      <span className="row resident-vote">
        <button type="button" className="btn" onClick={() => vote(r.id, 'confirm', voterId, here)}>
          <Icon name="circle-check" />
          Potwierdzam
        </button>
        <button type="button" className="btn" onClick={() => vote(r.id, 'deny', voterId, here)}>
          <Icon name="circle-x" />
          To nieprawda
        </button>
      </span>
    </li>
  );
}

function vote(reportId: Id, verdict: Vote['verdict'], voterId: Id, location: GeoPoint | null) {
  return createEntity('vote', { id: crypto.randomUUID(), reportId, verdict, voterId, createdAt: Date.now(), location });
}

function findIncident(items: ScoredIncident[], reportId: Id): ScoredIncident | undefined {
  return items.find((i) => i.incident.reportIds.includes(reportId));
}

function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m stąd` : `${(m / 1000).toFixed(1).replace('.', ',')} km stąd`;
}
