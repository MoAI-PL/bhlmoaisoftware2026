// Wspólny model danych frontu i serwera. Opis protokołu sync: docs/data-model.md

// Typy podstawowe

/** UUID v4 z crypto.randomUUID() */
export type Id = string;

/** ms od epoki Unix */
export type Millis = number;

/**
 * Znacznik HLC jako tekst: '<ms, 13 cyfr>-<licznik hex, 4 znaki>-<deviceId>'.
 * Dzięki stałej szerokości pól można porównywać zwykłym a < b.
 */
export type Hlc = string;

export interface GeoPoint {
  lat: number;
  lng: number;
}

export type Role = 'resident' | 'volunteer' | 'hq';

/** Szczebel drabiny łączności, którym dane dotarły do sztabu. */
export type Channel = 'online' | 'qr' | 'sms';

// Zasoby (punkty na mapie)

export type ResourceCategory =
  | 'water'      // punkt poboru wody / beczkowóz
  | 'generator'  // agregat prądotwórczy
  | 'charging'   // punkt ładowania telefonów
  | 'pharmacy'   // apteka
  | 'shelter'    // schron / punkt ogrzewania
  | 'hospital'   // szpital / punkt medyczny
  | 'food';      // punkt wydawania żywności

export type ResourceStatus = 'available' | 'limited' | 'unavailable' | 'unknown';

export interface Resource {
  id: Id;
  category: ResourceCategory;
  name: string;
  location: GeoPoint;
  status: ResourceStatus;
  /** zapas w % (paliwo, woda), null gdy nie dotyczy */
  level: number | null;
  /** np. liczba miejsc w schronie */
  capacity: number | null;
  note: string;
  /** kiedy ktoś ostatnio sprawdził punkt na miejscu */
  checkedAt: Millis;
  updatedBy: Id;
}

// Zgłoszenia

export type ReportCategory =
  | 'medical'      // potrzebna pomoc medyczna
  | 'fire'         // pożar
  | 'trapped'      // ludzie uwięzieni (winda, gruzowisko)
  | 'flood'        // zalanie
  | 'water'        // brak wody
  | 'power'        // brak prądu (np. sprzęt medyczny w domu)
  | 'blocked_road' // nieprzejezdna droga
  | 'other';       // inne / informacja

export type Severity = 'life' | 'health' | 'infrastructure' | 'info';

export interface Report {
  id: Id;
  category: ReportCategory;
  location: GeoPoint;
  people: number;
  /** osoby starsze, dzieci, chorzy */
  vulnerable: boolean;
  /** maks. REPORT_NOTE_MAX znaków, żeby zmieściło się w SMS */
  note: string;
  /** pseudonimowe id urządzenia, bez danych osobowych */
  reporterId: Id;
  createdAt: Millis;
  channel: Channel;
  /** null, dopóki deduplikacja nie przypisze zgłoszenia */
  incidentId: Id | null;
}

/** Potwierdzenie albo zaprzeczenie zgłoszenia. */
export interface Vote {
  id: Id;
  reportId: Id;
  verdict: 'confirm' | 'deny';
  voterId: Id;
  createdAt: Millis;
  /** głos z bliska waży więcej; null gdy brak GPS */
  location: GeoPoint | null;
}

// Incydenty (wynik deduplikacji zgłoszeń)

export type IncidentStatus = 'reported' | 'verified' | 'dispatched' | 'resolved' | 'rejected';

export interface Incident {
  id: Id;
  category: ReportCategory;
  /** środek klastra zgłoszeń */
  location: GeoPoint;
  reportIds: Id[];
  status: IncidentStatus;
  teamId: Id | null;
  createdAt: Millis;
  updatedAt: Millis;
}

/**
 * Wynik oceny incydentu. Nie synchronizujemy go, tylko liczymy na bieżąco
 * ze zgłoszeń i głosów, więc urządzenia nie mogą się tu rozjechać.
 */
export interface IncidentScore {
  incidentId: Id;
  credibility: number; // 0-100
  suspicious: boolean;
  priority: number;
  /** rozpiska do pokazania w sztabie, np. { label: '3 niezależne źródła', points: 30 } */
  breakdown: { label: string; points: number }[];
}

// Ekipy

export type TeamKind = 'medical' | 'fire' | 'logistics' | 'volunteers';
export type TeamStatus = 'available' | 'busy' | 'offline';

export interface Team {
  id: Id;
  name: string;
  kind: TeamKind;
  status: TeamStatus;
  location: GeoPoint;
  members: number;
  /** co ekipa ma ze sobą dla osób na sprzęcie medycznym */
  supplies?: Supply[];
}

// „Jestem bezpieczny”

/**
 * Znak życia od mieszkańca. Id = deviceId, więc kolejny meldunek z tego samego
 * telefonu nadpisuje poprzedni i sztab liczy telefony, a nie kliknięcia.
 */
export interface Checkin {
  id: Id;
  /** null, gdy nie było GPS ani wskazania na mapie */
  location: GeoPoint | null;
  /** ile osób jest razem z nadawcą bezpiecznych */
  people: number;
  createdAt: Millis;
  channel: Channel;
}

// Oddech: osoby, które w domu żyją dzięki sprzętowi na prąd

export type MedicalDevice = 'oxygen' | 'ventilator' | 'suction' | 'feeding_pump' | 'other';

/**
 * Profil i stan osoby na sprzęcie. Id = deviceId telefonu pacjenta albo opiekuna.
 * Profil wpisuje sama osoba, stan (prąd, bateria) zmienia się w trakcie blackoutu.
 */
export interface Patient {
  id: Id;
  /** jak zwracać się do osoby, np. „Pan Jan” */
  name: string;
  address: string;
  location: GeoPoint;
  /** piętro, domofon, kto otworzy */
  access: string;
  device: MedicalDevice;
  /** ile minut sprzęt działa na pełnej baterii, według instrukcji; 0 = bez baterii */
  batteryMin: number;
  /** zapas poza baterią (butla tlenowa, druga bateria) w minutach */
  backupMin: number;
  /** kiedy zgasł prąd; null, gdy prąd jest */
  powerOffAt: Millis | null;
  /** ostatni odczyt baterii z wyświetlacza sprzętu */
  batteryPct: number | null;
  batteryAt: Millis | null;
  /** duszność albo sprzęt przestał działać */
  urgent: boolean;
  /** ostatni znak życia z telefonu */
  lastSeenAt: Millis;
  registeredAt: Millis;
}

/** Co ratownik wiezie do pacjenta. */
export type Supply = 'battery' | 'oxygen' | 'generator' | 'transport';

export type VisitStatus = 'assigned' | 'en_route' | 'on_site' | 'done' | 'cancelled';

export type VisitOutcome = 'powered' | 'battery_swapped' | 'hospital';

/** Wizyta konkretnej ekipy u konkretnej osoby. Widzą ją sztab, ratownik i pacjent. */
export interface Visit {
  id: Id;
  patientId: Id;
  teamId: Id;
  status: VisitStatus;
  bring: Supply[];
  /** przewidywany przyjazd */
  etaAt: Millis;
  outcome: VisitOutcome | null;
  createdAt: Millis;
  updatedAt: Millis;
}

/** Obszar bez prądu, np. z komunikatu operatora sieci. */
export interface Outage {
  id: Id;
  name: string;
  center: GeoPoint;
  radiusM: number;
  startedAt: Millis;
  endedAt: Millis | null;
}

// Synchronizacja

export interface EntityMap {
  resource: Resource;
  report: Report;
  vote: Vote;
  incident: Incident;
  team: Team;
  checkin: Checkin;
  patient: Patient;
  visit: Visit;
  outage: Outage;
}

export type EntityName = keyof EntityMap;

/**
 * Jedna zmiana jednej encji. Zdarzenie o znanym już `id` jest pomijane,
 * więc ta sama paczka może dotrzeć np. i przez QR, i przez internet.
 */
export interface SyncEvent<E extends EntityName = EntityName> {
  id: Id;
  entity: E;
  entityId: Id;
  /** create: pełny obiekt, update: tylko zmienione pola */
  op: 'create' | 'update';
  fields: Partial<EntityMap[E]>;
  hlc: Hlc;
  /** update: HLC pól, które autor widział przed zmianą (wykrywanie konfliktów) */
  base?: Partial<Record<keyof EntityMap[E], Hlc>>;
  deviceId: Id;
  /** ustawia odbiorca */
  channel: Channel;
}

export interface StoredEvent extends SyncEvent {
  /** numer w dzienniku serwera, służy jako kursor `since` */
  seq: number;
}

/** Równoległa zmiana tych pól idzie na ekran konfliktu, reszta pól to zwykłe LWW. */
export const CRITICAL_FIELDS: { [E in EntityName]?: (keyof EntityMap[E])[] } = {
  resource: ['status', 'level'],
  incident: ['status', 'teamId'],
  visit: ['status', 'teamId'],
};

/** Encja na urządzeniu + HLC ostatniej zmiany każdego pola (do LWW per pole). */
export interface LocalRecord<E extends EntityName = EntityName> {
  entity: E;
  data: EntityMap[E];
  fieldHlc: Partial<Record<keyof EntityMap[E], Hlc>>;
}

/** Konflikt czekający na decyzję człowieka. */
export interface FieldConflict {
  id: Id;
  entity: EntityName;
  entityId: Id;
  field: string;
  local: { value: unknown; hlc: Hlc; deviceId: Id };
  remote: { value: unknown; hlc: Hlc; deviceId: Id };
  detectedAt: Millis;
}

// API serwera

/** POST /sync/push */
export interface PushRequest {
  deviceId: Id;
  events: SyncEvent[];
}

export interface PushResponse {
  /** także te, które serwer już znał */
  accepted: Id[];
  rejected: { id: Id; reason: string }[];
  cursor: number;
}

/** GET /sync/pull?since=<seq>&limit=<n> */
export interface PullResponse {
  events: StoredEvent[];
  cursor: number;
  hasMore: boolean;
  /**
   * Id bazy serwera. Inne niż ostatnio znaczy, że serwer zaczął od zera
   * (uśpiony Render traci dysk albo ktoś kliknął „Reset demo”), więc kursor trzeba wyzerować.
   */
  dbId: Id;
  /** kiedy bazę wyczyszczono przyciskiem „Reset demo”; null, gdy po prostu powstała od nowa */
  resetAt: Millis | null;
}

// Stałe

/** Waga grupy w priorytecie incydentu. */
export const SEVERITY_WEIGHT: Record<Severity, number> = {
  life: 4,
  health: 3,
  infrastructure: 2,
  info: 1,
};

export const REPORT_SEVERITY: Record<ReportCategory, Severity> = {
  medical: 'life',
  fire: 'life',
  trapped: 'life',
  flood: 'health',
  water: 'health',
  power: 'infrastructure',
  blocked_road: 'infrastructure',
  other: 'info',
};

/** Kody kategorii w SMS i QR. Nie zmieniać, bo stare wiadomości przestaną się parsować. */
export const REPORT_CATEGORY_CODE: Record<ReportCategory, string> = {
  medical: 'M',
  fire: 'F',
  trapped: 'T',
  flood: 'L',
  water: 'W',
  power: 'P',
  blocked_road: 'R',
  other: 'O',
};

// Deduplikacja: ta sama kategoria w promieniu 150 m i w ciągu 30 min
export const DEDUP_RADIUS_M = 150;
export const DEDUP_WINDOW_MS = 30 * 60 * 1000;

// 160 znaków SMS minus ok. 40 na kategorię, współrzędne i liczbę osób
export const REPORT_NOTE_MAX = 100;
