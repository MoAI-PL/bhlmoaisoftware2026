// Polskie etykiety, ikony (nazwy z lucide) i kolory plakietek dla kategorii i stanów.
import type {
  Channel,
  IncidentStatus,
  ReportCategory,
  ResourceCategory,
  ResourceStatus,
  Role,
  Severity,
  TeamKind,
} from '../types';
import { REPORT_SEVERITY } from '../types';

/** klasa .badge--<wariant> w base.css */
export type BadgeVariant = 'ok' | 'warn' | 'danger' | 'unknown' | 'primary';

// Zamknięta lista ikon: do paczki trafiają tylko te, a literówka to błąd kompilacji.
// Mapowanie na komponenty: app/src/components/Icon.tsx
export const ICON_NAMES = [
  'house', 'hand-helping', 'shield-alert',
  'droplet', 'zap', 'battery-charging', 'pill', 'hospital', 'utensils',
  'circle-check', 'triangle-alert', 'circle-x', 'circle-help',
  'heart-pulse', 'flame', 'door-closed', 'waves', 'glass-water', 'zap-off', 'construction', 'info',
  'clock', 'truck', 'ban',
  'wifi', 'wifi-off', 'refresh-cw', 'qr-code', 'message-square',
  'map-pin', 'send', 'users',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export interface Label {
  label: string;
  icon: IconName;
}

export const ROLE_LABEL: Record<Role, Label> = {
  resident: { label: 'Mieszkaniec', icon: 'house' },
  volunteer: { label: 'Wolontariusz', icon: 'hand-helping' },
  hq: { label: 'Sztab', icon: 'shield-alert' },
};

export const RESOURCE_CATEGORY_LABEL: Record<ResourceCategory, Label> = {
  water: { label: 'Woda', icon: 'droplet' },
  generator: { label: 'Agregat', icon: 'zap' },
  charging: { label: 'Ładowanie telefonu', icon: 'battery-charging' },
  pharmacy: { label: 'Apteka', icon: 'pill' },
  shelter: { label: 'Schronienie i ciepło', icon: 'house' },
  hospital: { label: 'Pomoc medyczna', icon: 'hospital' },
  food: { label: 'Żywność', icon: 'utensils' },
};

export const RESOURCE_STATUS_LABEL: Record<ResourceStatus, Label & { variant: BadgeVariant }> = {
  available: { label: 'Działa', icon: 'circle-check', variant: 'ok' },
  limited: { label: 'Ograniczone', icon: 'triangle-alert', variant: 'warn' },
  unavailable: { label: 'Nie działa', icon: 'circle-x', variant: 'danger' },
  unknown: { label: 'Brak danych', icon: 'circle-help', variant: 'unknown' },
};

// Kolejność kafelków przy zgłaszaniu: najpierw zagrożenie życia
export const REPORT_CATEGORY_ORDER: ReportCategory[] = [
  'medical',
  'fire',
  'trapped',
  'flood',
  'water',
  'power',
  'blocked_road',
  'other',
];

export const REPORT_CATEGORY_LABEL: Record<ReportCategory, Label & { severity: Severity }> = {
  medical: { label: 'Pomoc medyczna', icon: 'heart-pulse', severity: REPORT_SEVERITY.medical },
  fire: { label: 'Pożar', icon: 'flame', severity: REPORT_SEVERITY.fire },
  trapped: { label: 'Ktoś uwięziony', icon: 'door-closed', severity: REPORT_SEVERITY.trapped },
  flood: { label: 'Zalanie', icon: 'waves', severity: REPORT_SEVERITY.flood },
  water: { label: 'Brak wody', icon: 'glass-water', severity: REPORT_SEVERITY.water },
  power: { label: 'Brak prądu', icon: 'zap-off', severity: REPORT_SEVERITY.power },
  blocked_road: { label: 'Droga zablokowana', icon: 'construction', severity: REPORT_SEVERITY.blocked_road },
  other: { label: 'Inne', icon: 'info', severity: REPORT_SEVERITY.other },
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  life: 'Zagrożenie życia',
  health: 'Zagrożenie zdrowia',
  infrastructure: 'Infrastruktura',
  info: 'Informacja',
};

// forResident: tekst, który widzi osoba zgłaszająca
export const INCIDENT_STATUS_LABEL: Record<
  IncidentStatus,
  Label & { variant: BadgeVariant; forResident: string }
> = {
  reported: { label: 'Zgłoszone', icon: 'clock', variant: 'unknown', forResident: 'Zgłoszenie przyjęte' },
  verified: { label: 'Potwierdzone', icon: 'circle-check', variant: 'warn', forResident: 'Sztab potwierdził zgłoszenie' },
  dispatched: { label: 'Ekipa w drodze', icon: 'truck', variant: 'primary', forResident: 'Pomoc w drodze' },
  resolved: { label: 'Rozwiązane', icon: 'circle-check', variant: 'ok', forResident: 'Sprawa załatwiona' },
  rejected: { label: 'Odrzucone', icon: 'ban', variant: 'danger', forResident: 'Nie potwierdzono zgłoszenia' },
};

export const TEAM_KIND_LABEL: Record<TeamKind, Label> = {
  medical: { label: 'Ratownictwo medyczne', icon: 'heart-pulse' },
  fire: { label: 'Straż pożarna', icon: 'flame' },
  logistics: { label: 'Logistyka', icon: 'truck' },
  volunteers: { label: 'Wolontariusze', icon: 'hand-helping' },
};

export const CHANNEL_LABEL: Record<Channel, Label> = {
  online: { label: 'Internet', icon: 'wifi' },
  qr: { label: 'Kurier QR', icon: 'qr-code' },
  sms: { label: 'SMS', icon: 'message-square' },
};

/** klasa .conn-bar--<stan> w base.css */
export type ConnState = 'online' | 'syncing' | 'offline';

export const CONN_LABEL: Record<ConnState, Label> = {
  online: { label: 'Połączono', icon: 'wifi' },
  syncing: { label: 'Wysyłam zmiany…', icon: 'refresh-cw' },
  offline: { label: 'Brak sieci. Pracujesz offline', icon: 'wifi-off' },
};

// Komunikaty dla użytkownika, zawsze po ludzku
export const MESSAGES = {
  savedOffline: 'Zapisane w telefonie. Wyślemy, gdy wróci zasięg.',
  sent: 'Wysłane do sztabu.',
  queued: (n: number) => `Czeka na wysłanie: ${n}`,
  bytesSent: (b: number) => `Przesłano ${formatBytes(b)}`,
  checkedAgo: (minutes: number) =>
    minutes < 1 ? 'sprawdzone przed chwilą' : `sprawdzone ${minutes} min temu`,
} as const;

/** 214 -> '214 B', 4300 -> '4,2 KB' */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
}

/** Polska odmiana: plural(5, ['zgłoszenie', 'zgłoszenia', 'zgłoszeń']) -> "5 zgłoszeń" */
export function plural(n: number, [one, few, many]: [string, string, string]): string {
  const word =
    n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;
  return `${n} ${word}`;
}

export const REPORTS: [string, string, string] = ['zgłoszenie', 'zgłoszenia', 'zgłoszeń'];
