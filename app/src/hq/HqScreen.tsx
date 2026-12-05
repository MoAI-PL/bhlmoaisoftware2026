// Dashboard sztabu (T22): incydenty po deduplikacji, od najwyższego priorytetu,
// z wiarygodnością i flagą „podejrzane”, obok mapa.
import { useCallback, useMemo, useState } from 'react';
import {
  CHANNEL_LABEL,
  INCIDENT_STATUS_LABEL,
  REPORT_CATEGORY_LABEL,
  type BadgeVariant,
  type Channel,
  type Id,
  type IncidentScore,
  type Severity,
} from '@moai/shared';
import { Icon } from '../components/Icon';
import { plural } from '../plural';
import { useNow } from '../useNow';
import { useEntities } from '../db/hooks';
import { DispatchPanel } from './DispatchPanel';
import { IncidentMap } from './IncidentMap';
import { ResetDemoButton } from './ResetDemoButton';
import { useIncidents, type ScoredIncident } from './useIncidents';
import { silenceLabel, useSilence } from './useSilence';
import './hq.css';

type Filter = 'all' | Severity | 'suspicious';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'life', label: 'Życie' },
  { id: 'health', label: 'Zdrowie' },
  { id: 'infrastructure', label: 'Infrastruktura' },
  { id: 'suspicious', label: 'Podejrzane' },
];

function matches(filter: Filter, { incident, score }: ScoredIncident): boolean {
  if (filter === 'all') return true;
  if (filter === 'suspicious') return score.suspicious;
  return REPORT_CATEGORY_LABEL[incident.category].severity === filter;
}

export function HqScreen() {
  const data = useIncidents();
  const teams = useEntities('team');
  const checkins = useEntities('checkin') ?? [];
  const safePeople = checkins.reduce((sum, c) => sum + c.people, 0);
  const silent = useSilence();
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<Id | null>(null);
  const select = useCallback((id: Id | null) => setSelectedId(id), []);

  const visible = useMemo(() => data?.items.filter((i) => matches(filter, i)) ?? [], [data, filter]);

  if (!data) return <main className="page">Wczytuję…</main>;
  const suspicious = data.items.filter((i) => i.score.suspicious).length;

  return (
    <main className="hq">
      <header className="hq__header">
        <div className="row app-header">
          <h1>Sztab</h1>
          <div className="row hq__actions">
            <ResetDemoButton />
            <a className="btn" href="#">
              <Icon name="map-pin" />
              Mapa zasobów
            </a>
          </div>
        </div>
        <p className="hq__summary">
          {plural(data.reportCount, 'zgłoszenie', 'zgłoszenia', 'zgłoszeń')} →{' '}
          <strong>{plural(data.items.length, 'incydent', 'incydenty', 'incydentów')}</strong>
          {suspicious > 0 && <> · {plural(suspicious, 'podejrzany', 'podejrzane', 'podejrzanych')}</>}
          {checkins.length > 0 && (
            <>
              {' '}· <Icon name="circle-check" /> bezpieczni: {plural(safePeople, 'osoba', 'osoby', 'osób')} ({plural(checkins.length, 'meldunek', 'meldunki', 'meldunków')})
            </>
          )}
        </p>
        {silent.length > 0 && (
          <div className="notice silence-notice" role="status">
            <Icon name="wifi-off" />
            <div>
              <strong>Mapa ciszy: {plural(silent.length, 'obszar', 'obszary', 'obszarów')} bez sygnału od ponad 2 h.</strong>{' '}
              Może tam nie być zasięgu. Wyślij kuriera albo ekipę.
              <ul className="silence-notice__list">
                {silent.slice(0, 3).map((cell) => (
                  <li key={cell.key}>{silenceLabel(cell)}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <div className="chip-row" role="toolbar" aria-label="Filtr incydentów">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="btn chip"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      <ol className="hq__list" aria-label="Incydenty od najważniejszego">
        {visible.length === 0 && <li className="muted">Brak incydentów w tym filtrze.</li>}
        {visible.map((item) => (
          <li key={item.incident.id}>
            <IncidentCard
              item={item}
              selected={item.incident.id === selectedId}
              onSelect={() => select(item.incident.id === selectedId ? null : item.incident.id)}
            />
            {item.incident.id === selectedId && <DispatchPanel incident={item.incident} teams={teams ?? []} />}
          </li>
        ))}
      </ol>

      <IncidentMap items={visible} selectedId={selectedId} onSelect={select} silent={silent} />
    </main>
  );
}

function IncidentCard({ item, selected, onSelect }: { item: ScoredIncident; selected: boolean; onSelect: () => void }) {
  const { incident, score, reports } = item;
  const now = useNow(60_000);
  const cat = REPORT_CATEGORY_LABEL[incident.category];
  const status = INCIDENT_STATUS_LABEL[incident.status];
  const people = Math.max(...reports.map((r) => r.people));
  const vulnerable = reports.some((r) => r.vulnerable);
  const channels = [...new Set(reports.map((r) => r.channel))] as Channel[];
  const minutes = Math.max(0, Math.round((now - incident.createdAt) / 60_000));
  const latestNote = [...reports].sort((a, b) => b.createdAt - a.createdAt).find((r) => r.note)?.note;

  return (
    <button
      type="button"
      className={`card hq-card${score.suspicious ? ' hq-card--suspicious' : ''}`}
      data-severity={cat.severity}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="row hq-card__head">
        <Icon name={cat.icon} className="icon hq-card__icon" />
        <span className="hq-card__title">{cat.label}</span>
        <span className={`badge badge--${status.variant}`}>
          <Icon name={status.icon} />
          {status.label}
        </span>
      </span>

      <span className="row hq-card__meta">
        <CredibilityBadge score={score} />
        <span>{plural(reports.length, 'zgłoszenie', 'zgłoszenia', 'zgłoszeń')}</span>
        {people > 1 && <span>do {people} osób</span>}
        {vulnerable && (
          <span className="hq-card__vulnerable">
            <Icon name="users" />
            osoby narażone
          </span>
        )}
      </span>

      {latestNote && <span className="hq-card__note">„{latestNote}”</span>}

      <span className="row hq-card__foot muted">
        <span>
          <Icon name="clock" /> od {minutes} min
        </span>
        <span className="hq-card__channels">
          {channels.map((c) => (
            <Icon key={c} name={CHANNEL_LABEL[c].icon} title={CHANNEL_LABEL[c].label} />
          ))}
        </span>
        <span>Priorytet {score.priority}</span>
      </span>
    </button>
  );
}

function CredibilityBadge({ score }: { score: IncidentScore }) {
  if (score.suspicious) {
    return (
      <span className="badge badge--danger">
        <Icon name="triangle-alert" />
        Podejrzane · {score.credibility}
      </span>
    );
  }
  const variant: BadgeVariant = score.credibility >= 70 ? 'ok' : 'warn';
  return (
    <span className={`badge badge--${variant}`}>
      <Icon name={variant === 'ok' ? 'circle-check' : 'circle-help'} />
      Wiarygodność {score.credibility}
    </span>
  );
}
