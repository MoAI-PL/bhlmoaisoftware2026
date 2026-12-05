import { useEffect } from 'react';
import L from 'leaflet';
import { REPORT_CATEGORY_LABEL, type Id, type SilentCell } from '@moai/shared';
import { escapeHtml, svgIcon } from '../map/pinIcon';
import { useBaseMap } from '../map/useBaseMap';
import type { ScoredIncident } from './useIncidents';
import { silenceLabel } from './useSilence';

const PIN = 48;

interface Props {
  items: ScoredIncident[];
  selectedId: Id | null;
  onSelect: (id: Id | null) => void;
  silent: SilentCell[];
}

// Pinezka incydentu: kolor = grupa wagi, ikona = kategoria, liczba = ile zgłoszeń.
// Podejrzane są szare i przerywane, żeby od razu odróżniały się od prawdziwych.
function incidentIcon({ incident, score }: ScoredIncident, selected: boolean): L.DivIcon {
  const cat = REPORT_CATEGORY_LABEL[incident.category];
  const classes = ['inc-pin', `inc-pin--${cat.severity}`, score.suspicious && 'inc-pin--suspicious', selected && 'inc-pin--selected']
    .filter(Boolean)
    .join(' ');
  const label = escapeHtml(
    `${cat.label}, ${incident.reportIds.length} zgł., wiarygodność ${score.credibility}${score.suspicious ? ', podejrzane' : ''}`,
  );
  return L.divIcon({
    className: 'res-pin-wrap',
    iconSize: [PIN, PIN],
    iconAnchor: [PIN / 2, PIN / 2],
    html:
      `<div class="${classes}" role="img" aria-label="${label}">` +
      svgIcon(cat.icon, 'inc-pin__icon') +
      `<span class="inc-pin__count">${incident.reportIds.length}</span>` +
      `</div>`,
  });
}

export function IncidentMap({ items, selectedId, onSelect, silent }: Props) {
  const { mapEl, map, layer } = useBaseMap(() => onSelect(null));

  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    for (const item of items) {
      const { incident } = item;
      L.marker([incident.location.lat, incident.location.lng], {
        icon: incidentIcon(item, incident.id === selectedId),
        keyboard: true,
        zIndexOffset: incident.id === selectedId ? 1000 : 0,
      })
        .on('click', () => onSelect(incident.id))
        .addTo(group);
    }
  }, [items, selectedId, onSelect, layer]);

  // mapa ciszy: osobna warstwa pod pinezkami
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const group = L.layerGroup().addTo(m);
    for (const cell of silent) {
      L.rectangle(cell.bounds, { className: 'silence-cell' })
        .bindTooltip(silenceLabel(cell))
        .addTo(group);
    }
    return () => {
      group.remove();
    };
  }, [silent, map]);

  // po wybraniu z listy przesuwamy mapę na incydent
  useEffect(() => {
    const inc = items.find((i) => i.incident.id === selectedId)?.incident;
    if (inc) map.current?.panTo([inc.location.lat, inc.location.lng]);
  }, [selectedId, items, map]);

  return <div ref={mapEl} className="res-map hq-map" />;
}
