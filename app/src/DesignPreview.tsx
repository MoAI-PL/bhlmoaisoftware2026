// Podgląd design systemu (T05), dostępny pod /#design.
// Pokazuje wszystkie komponenty w motywie jasnym, ciemnym i oszczędnym.
import { useEffect, useState } from 'react';
import {
  CONN_LABEL,
  INCIDENT_STATUS_LABEL,
  MESSAGES,
  REPORT_CATEGORY_LABEL,
  REPORT_CATEGORY_ORDER,
  RESOURCE_CATEGORY_LABEL,
  RESOURCE_STATUS_LABEL,
  SEVERITY_LABEL,
  type ConnState,
  type IncidentStatus,
  type ResourceCategory,
  type ResourceStatus,
  type Severity,
} from '@moai/shared';
import { Icon } from './components/Icon';

type Theme = 'light' | 'dark' | 'saver';

const THEMES: { id: Theme; label: string }[] = [
  { id: 'light', label: 'Jasny' },
  { id: 'dark', label: 'Ciemny' },
  { id: 'saver', label: 'Oszczędny' },
];

/** Ustawia atrybuty motywu na <html>, z których korzysta tokens.css. */
function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme === 'light' ? 'light' : 'dark';
  if (theme === 'saver') root.dataset.power = 'saver';
  else delete root.dataset.power;
}

export function DesignPreview() {
  const [theme, setTheme] = useState<Theme>('light');
  const [picked, setPicked] = useState<string>('water');

  useEffect(() => applyTheme(theme), [theme]);

  return (
    <>
      {(Object.keys(CONN_LABEL) as ConnState[]).map((state) => (
        <div key={state} className={`conn-bar conn-bar--${state}`} style={{ position: 'static' }}>
          <span className="row">
            <Icon name={CONN_LABEL[state].icon} />
            {CONN_LABEL[state].label}
          </span>
          <span className="conn-bar__detail">{MESSAGES.queued(3)}</span>
          <span className="conn-bar__detail">{MESSAGES.bytesSent(418)}</span>
        </div>
      ))}

      <main className="page stack">
        <h1>Design system</h1>

        <div className="row" role="group" aria-label="Motyw">
          {THEMES.map((t) => (
            <button
              key={t.id}
              className={`btn ${theme === t.id ? 'btn--primary' : ''}`}
              aria-pressed={theme === t.id}
              onClick={() => setTheme(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <h2>Przyciski</h2>
        <button className="btn btn--sos btn--block">
          <Icon name="triangle-alert" />
          Zgłoś
        </button>
        <button className="btn btn--primary btn--block">
          <Icon name="send" />
          Wyślij zgłoszenie
        </button>
        <button className="btn btn--block">
          <Icon name="qr-code" />
          Kurier QR
        </button>

        <h2>Kategorie zgłoszeń</h2>
        <div className="tile-grid">
          {REPORT_CATEGORY_ORDER.map((cat) => {
            const c = REPORT_CATEGORY_LABEL[cat];
            return (
              <button
                key={cat}
                className="tile"
                data-severity={c.severity}
                aria-pressed={picked === cat}
                onClick={() => setPicked(cat)}
              >
                <Icon name={c.icon} />
                {c.label}
              </button>
            );
          })}
        </div>

        <h2>Grupy wagi</h2>
        <div className="stack">
          {(Object.keys(SEVERITY_LABEL) as Severity[]).map((s) => (
            <div key={s} className="card" data-severity={s}>
              {SEVERITY_LABEL[s]}
            </div>
          ))}
        </div>

        <h2>Punkty zasobów</h2>
        <div className="stack">
          {(Object.keys(RESOURCE_CATEGORY_LABEL) as ResourceCategory[]).map((cat, i) => {
            const statuses = Object.keys(RESOURCE_STATUS_LABEL) as ResourceStatus[];
            const st = RESOURCE_STATUS_LABEL[statuses[i % statuses.length]];
            return (
              <div key={cat} className="card row" style={{ justifyContent: 'space-between' }}>
                <span className="row">
                  <Icon name={RESOURCE_CATEGORY_LABEL[cat].icon} />
                  <span>
                    <strong>{RESOURCE_CATEGORY_LABEL[cat].label}</strong>
                    <br />
                    <span className="muted">{MESSAGES.checkedAgo(i * 7)}</span>
                  </span>
                </span>
                <span className={`badge badge--${st.variant}`}>
                  <Icon name={st.icon} />
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>

        <h2>Statusy incydentu</h2>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {(Object.keys(INCIDENT_STATUS_LABEL) as IncidentStatus[]).map((s) => (
            <span key={s} className={`badge badge--${INCIDENT_STATUS_LABEL[s].variant}`}>
              <Icon name={INCIDENT_STATUS_LABEL[s].icon} />
              {INCIDENT_STATUS_LABEL[s].label}
            </span>
          ))}
        </div>

        <h2>Komunikat</h2>
        <div className="notice" role="status">
          <Icon name="circle-check" />
          {MESSAGES.savedOffline}
        </div>
      </main>
    </>
  );
}
