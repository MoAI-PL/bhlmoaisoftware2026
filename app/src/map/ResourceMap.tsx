import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  RESOURCE_CATEGORY_LABEL,
  RESOURCE_STATUS_LABEL,
  type Resource,
  type ResourceCategory,
} from '@moai/shared';
import { Icon } from '../components/Icon';
import { freshness } from './freshness';
import { pinIcon } from './pinIcon';
import './map.css';

/** Obszar demo: Praga-Północ. */
export const DEMO_CENTER: L.LatLngExpression = [52.2555, 21.0345];
export const DEMO_ZOOM = 15;

const CATEGORIES = Object.keys(RESOURCE_CATEGORY_LABEL) as ResourceCategory[];

interface Props {
  /** Zasoby do pokazania. Źródło danych (Dexie, T11) podaje je z zewnątrz. */
  resources: Resource[];
}

/**
 * Mapa zasobów (T15): pinezki wg kategorii, stan punktu i świeżość danych.
 * Dotknięcie pinezki pokazuje kartę ze szczegółami pod mapą.
 * Filtr kategorii: jedno dotknięcie „Woda” pokazuje tylko punkty z wodą.
 */
export function ResourceMap({ resources }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  const [filter, setFilter] = useState<ResourceCategory | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const now = useNow(60_000);

  // Mapa tworzona raz. Kafelki OSM; zapis offline obszaru demo to T16.
  useEffect(() => {
    if (!mapEl.current || map.current) return;
    const m = L.map(mapEl.current, { zoomControl: true }).setView(DEMO_CENTER, DEMO_ZOOM);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">Współtwórcy OpenStreetMap</a>',
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on('click', () => setSelectedId(null));
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  const visible = useMemo(
    () => (filter ? resources.filter((r) => r.category === filter) : resources),
    [resources, filter],
  );

  // Pinezki odtwarzamy przy każdej zmianie danych, filtra lub minuty (świeżość).
  // Przy kilkudziesięciu punktach to tańsze i prostsze niż śledzenie pojedynczych zmian.
  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    for (const r of visible) {
      const fresh = freshness(r.checkedAt, now).level;
      L.marker([r.location.lat, r.location.lng], {
        icon: pinIcon(r, fresh, r.id === selectedId),
        keyboard: true,
        zIndexOffset: r.id === selectedId ? 1000 : 0,
      })
        .on('click', () => setSelectedId(r.id))
        .addTo(group);
    }
  }, [visible, now, selectedId]);

  const selected = resources.find((r) => r.id === selectedId) ?? null;

  return (
    <section className="res-map-screen" aria-label="Mapa zasobów">
      <div className="chip-row" role="toolbar" aria-label="Pokaż kategorię">
        <button
          type="button"
          className="btn chip"
          aria-pressed={filter === null}
          onClick={() => setFilter(null)}
        >
          Wszystko
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            className="btn chip"
            aria-pressed={filter === c}
            onClick={() => setFilter(filter === c ? null : c)}
          >
            <Icon name={RESOURCE_CATEGORY_LABEL[c].icon} />
            {RESOURCE_CATEGORY_LABEL[c].label}
          </button>
        ))}
      </div>

      <div ref={mapEl} className="res-map" />

      {selected ? (
        <ResourceCard resource={selected} now={now} onClose={() => setSelectedId(null)} />
      ) : (
        <p className="muted res-map-hint">
          {visible.length === 0 ? 'Brak punktów w tej kategorii.' : 'Dotknij punktu na mapie, żeby zobaczyć szczegóły.'}
        </p>
      )}
    </section>
  );
}

function ResourceCard({ resource: r, now, onClose }: { resource: Resource; now: number; onClose: () => void }) {
  const cat = RESOURCE_CATEGORY_LABEL[r.category];
  const st = RESOURCE_STATUS_LABEL[r.status];
  const fr = freshness(r.checkedAt, now);

  return (
    <article className="card res-card" aria-live="polite">
      <div className="row res-card__head">
        <Icon name={cat.icon} className="icon res-card__icon" />
        <div>
          <h2 className="res-card__title">{r.name}</h2>
          <p className="muted">{cat.label}</p>
        </div>
      </div>

      <div className="row res-card__meta">
        <span className={`badge badge--${st.variant}`}>
          <Icon name={st.icon} />
          {st.label}
        </span>
        {r.level !== null && <span className="res-card__level">Zapas: {r.level}%</span>}
        {r.capacity !== null && <span className="res-card__level">Miejsc: {r.capacity}</span>}
      </div>

      <p className={`res-card__fresh res-card__fresh--${fr.level}`}>
        <Icon name="clock" />
        {fr.label}
        {fr.level === 'stale' && ' — dane mogą być nieaktualne'}
      </p>

      {r.note && <p>{r.note}</p>}

      <button type="button" className="btn btn--block" onClick={onClose}>
        Zamknij
      </button>
    </article>
  );
}

/** Aktualny czas odświeżany co `intervalMs` — żeby „sprawdzone X min temu” samo się zmieniało. */
function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
