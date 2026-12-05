// Wygląd pinezki zasobu na mapie Leaflet.
// Kolor nigdy nie jest jedynym nośnikiem informacji (design system T05):
// - ikona w środku = kategoria (woda, agregat, apteka…),
// - kolor tła + symbol w rogu = stan (✓ działa, ! ograniczone, ✕ nie działa, ? brak danych),
// - przerywana, przygaszona obwódka = dane nieaktualne (świeżość).
import L from 'leaflet';
import {
  BatteryCharging,
  CircleCheck,
  CircleHelp,
  CircleX,
  Droplet,
  Hospital,
  House,
  Pill,
  TriangleAlert,
  Utensils,
  Zap,
  type IconNode,
} from 'lucide';
import {
  RESOURCE_CATEGORY_LABEL,
  RESOURCE_STATUS_LABEL,
  type IconName,
  type Resource,
} from '@moai/shared';
import type { FreshnessLevel } from './freshness';

// Ikony z pakietu `lucide` (wersja bez Reacta) jako dane SVG — Leaflet potrzebuje HTML-a, nie komponentu.
const PIN_ICONS: Partial<Record<IconName, IconNode>> = {
  droplet: Droplet,
  zap: Zap,
  'battery-charging': BatteryCharging,
  pill: Pill,
  house: House,
  hospital: Hospital,
  utensils: Utensils,
  'circle-check': CircleCheck,
  'triangle-alert': TriangleAlert,
  'circle-x': CircleX,
  'circle-help': CircleHelp,
};

function svg(name: IconName, cls: string): string {
  const node = PIN_ICONS[name] ?? CircleHelp;
  const children = node
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ');
      return `<${tag} ${a}/>`;
    })
    .join('');
  return (
    `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" ` +
    `stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `${children}</svg>`
  );
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const PIN_SIZE = 48;

export function pinIcon(r: Resource, fresh: FreshnessLevel, selected: boolean): L.DivIcon {
  const cat = RESOURCE_CATEGORY_LABEL[r.category];
  const st = RESOURCE_STATUS_LABEL[r.status];
  const classes = ['res-pin', `res-pin--${st.variant}`, `res-pin--${fresh}`, selected ? 'res-pin--selected' : '']
    .filter(Boolean)
    .join(' ');
  const label = escapeHtml(`${cat.label}: ${r.name}. ${st.label}`);

  return L.divIcon({
    className: 'res-pin-wrap', // bez domyślnego białego kwadratu Leafleta
    iconSize: [PIN_SIZE, PIN_SIZE],
    iconAnchor: [PIN_SIZE / 2, PIN_SIZE / 2],
    html:
      `<div class="${classes}" role="img" aria-label="${label}">` +
      svg(cat.icon, 'res-pin__icon') +
      `<span class="res-pin__status">${svg(st.icon, 'res-pin__status-icon')}</span>` +
      `</div>`,
  });
}
