// Pinezka zasobu: ikona = kategoria, kolor + symbol w rogu = stan,
// przygaszona przerywana obwódka = stare dane. Kolor nigdy nie występuje sam.
import L from 'leaflet';
import {
  Activity,
  Ambulance,
  BatteryCharging,
  CircleCheck,
  CircleHelp,
  CircleX,
  Construction,
  DoorClosed,
  Droplet,
  Flame,
  GlassWater,
  HeartPulse,
  Hospital,
  House,
  Info,
  Pill,
  Plug,
  TriangleAlert,
  Utensils,
  Waves,
  Wind,
  Zap,
  ZapOff,
  type IconNode,
} from 'lucide';
import {
  RESOURCE_CATEGORY_LABEL,
  RESOURCE_STATUS_LABEL,
  type IconName,
  type Resource,
} from '@moai/shared';
import type { FreshnessLevel } from './freshness';

// Leaflet potrzebuje HTML-a, więc bierzemy ikony z `lucide` (bez Reacta).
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
  'heart-pulse': HeartPulse,
  flame: Flame,
  'door-closed': DoorClosed,
  waves: Waves,
  'glass-water': GlassWater,
  'zap-off': ZapOff,
  construction: Construction,
  info: Info,
  wind: Wind,
  activity: Activity,
  plug: Plug,
  ambulance: Ambulance,
};

export const PIN_SIZE = 48;

export function svgIcon(name: IconName, cls: string): string {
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

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function pinIcon(r: Resource, fresh: FreshnessLevel, selected: boolean): L.DivIcon {
  const cat = RESOURCE_CATEGORY_LABEL[r.category];
  const st = RESOURCE_STATUS_LABEL[r.status];
  const classes = ['res-pin', `res-pin--${st.variant}`, `res-pin--${fresh}`, selected && 'res-pin--selected']
    .filter(Boolean)
    .join(' ');
  const label = escapeHtml(`${cat.label}: ${r.name}. ${st.label}`);

  return L.divIcon({
    className: 'res-pin-wrap',
    iconSize: [PIN_SIZE, PIN_SIZE],
    iconAnchor: [PIN_SIZE / 2, PIN_SIZE / 2],
    html:
      `<div class="${classes}" role="img" aria-label="${label}">` +
      svgIcon(cat.icon, 'res-pin__icon') +
      `<span class="res-pin__status">${svgIcon(st.icon, 'res-pin__status-icon')}</span>` +
      `</div>`,
  });
}
