/**
 * Wspólny kontrakt danych dla aplikacji (app/) i serwera (server/).
 *
 * Zasady:
 * - Każde urządzenie trzyma lokalną kopię encji (IndexedDB) i zapisuje zmiany
 *   jako zdarzenia (SyncEvent) do kolejki wychodzącej (outbox).
 * - Serwer przechowuje dziennik zdarzeń i nadaje im rosnący numer `seq`,
 *   który służy jako kursor przy pobieraniu delt.
 * - Konflikty rozstrzygamy per pole: wygrywa wartość z większym znacznikiem HLC
 *   (LWW). Dla pól krytycznych (CRITICAL_FIELDS) równoległa zmiana nie jest
 *   rozstrzygana automatycznie, tylko trafia na ekran „konflikt: wybierz/scal”.
 * - Czasy to milisekundy od epoki Unix (number), identyfikatory to UUID v4.
 *
 * Szczegółowy opis: docs/data-model.md
 */

// ---------------------------------------------------------------------------
// Typy podstawowe
// ---------------------------------------------------------------------------

/** UUID v4 nadawany na urządzeniu (crypto.randomUUID()). */
export type Id = string;

/** Czas w milisekundach od epoki Unix. */
export type Millis = number;

/**
 * Znacznik Hybrid Logical Clock zapisany jako tekst, który da się porównywać
 * zwykłym porównaniem napisów (a < b):
 *   "<czas ms, 13 cyfr>-<licznik, 4 cyfry hex>-<deviceId>"
 * np. "1764936000000-0003-7f3a9c"
 */
export type Hlc = string;

/** Punkt na mapie (WGS84). */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Rola wybrana w przełączniku na górze aplikacji. */
export type Role = "resident" | "volunteer" | "hq";

/** Kanał, którym dane dotarły do sztabu (szczebel drabiny łączności). */
export type Channel = "online" | "qr" | "sms";

// ---------------------------------------------------------------------------
// Zasób: punkt na mapie (woda, agregat, apteka, schron, szpital...)
// ---------------------------------------------------------------------------

export type ResourceCategory =
  | "water"      // punkt poboru wody / beczkowóz
  | "generator"  // agregat prądotwórczy
  | "charging"   // punkt ładowania telefonów
  | "pharmacy"   // apteka
  | "shelter"    // schron / punkt ogrzewania
  | "hospital"   // szpital / punkt medyczny
  | "food";      // punkt wydawania żywności

/** Stan punktu widoczny na mapie (zawsze ikona + tekst + kolor). */
export type ResourceStatus = "available" | "limited" | "unavailable" | "unknown";

export interface Resource {
  id: Id;
  category: ResourceCategory;
  name: string;
  location: GeoPoint;
  status: ResourceStatus;
  /** Poziom zapasu w procentach 0–100 (paliwo, woda); null gdy nie dotyczy. */
  level: number | null;
  /** Pojemność, np. liczba miejsc w schronie; null gdy nie dotyczy. */
  capacity: number | null;
  note: string;
  /** Kiedy ktoś ostatnio sprawdził punkt na miejscu („świeżość” danych). */
  checkedAt: Millis;
  updatedBy: Id;
}

// ---------------------------------------------------------------------------
// Zgłoszenie: surowa informacja od mieszkańca lub wolontariusza
// ---------------------------------------------------------------------------

export type ReportCategory =
  | "medical"      // potrzebna pomoc medyczna
  | "fire"         // pożar
  | "trapped"      // ludzie uwięzieni (winda, gruzowisko)
  | "flood"        // zalanie
  | "water"        // brak wody
  | "power"        // brak prądu (np. sprzęt medyczny w domu)
  | "blocked_road" // nieprzejezdna droga
  | "other";       // inne / informacja

/** Grupa wagi kategorii używana w priorytecie incydentu. */
export type Severity = "life" | "health" | "infrastructure" | "info";

export interface Report {
  id: Id;
  category: ReportCategory;
  location: GeoPoint;
  /** Ile osób jest dotkniętych (domyślnie 1). */
  people: number;
  /** Czy wśród poszkodowanych są osoby szczególnie narażone (starsze, dzieci, chore). */
  vulnerable: boolean;
  /** Krótki opis, maks. REPORT_NOTE_MAX znaków (musi się zmieścić w SMS). */
  note: string;
  /** Pseudonimowy identyfikator urządzenia zgłaszającego. */
  reporterId: Id;
  createdAt: Millis;
  /** Którym kanałem zgłoszenie dotarło do sztabu. */
  channel: Channel;
  /** Incydent, do którego deduplikacja przypisała zgłoszenie; null przed przypisaniem. */
  incidentId: Id | null;
}

/** Potwierdzenie albo zaprzeczenie zgłoszenia przez wolontariusza / mieszkańca. */
export interface Vote {
  id: Id;
  reportId: Id;
  verdict: "confirm" | "deny";
  voterId: Id;
  createdAt: Millis;
  /** Gdzie był głosujący (głos z bliska waży więcej); null gdy brak GPS. */
  location: GeoPoint | null;
}

// ---------------------------------------------------------------------------
// Incydent: wynik deduplikacji, wiele zgłoszeń → jeden incydent
// ---------------------------------------------------------------------------

/** Ścieżka statusów widoczna u wszystkich, także u zgłaszającego. */
export type IncidentStatus = "reported" | "verified" | "dispatched" | "resolved" | "rejected";

export interface Incident {
  id: Id;
  category: ReportCategory;
  /** Środek klastra zgłoszeń. */
  location: GeoPoint;
  reportIds: Id[];
  status: IncidentStatus;
  /** Przypisana ekipa; null gdy nikt nie jedzie. */
  teamId: Id | null;
  createdAt: Millis;
  updatedAt: Millis;
}

/**
 * Wiarygodność i priorytet nie są synchronizowane, tylko liczone na bieżąco
 * ze zgłoszeń i głosów (T20, T21). Ten typ opisuje wynik obliczeń, razem
 * z rozpiską punktów pokazywaną w sztabie („dlaczego?”).
 */
export interface IncidentScore {
  incidentId: Id;
  /** 0–100 */
  credibility: number;
  suspicious: boolean;
  priority: number;
  /** Rozpiska, np. { label: "3 niezależne źródła", points: +30 } */
  breakdown: { label: string; points: number }[];
}

// ---------------------------------------------------------------------------
// Ekipa: zasób sztabu wysyłany do incydentów
// ---------------------------------------------------------------------------

export type TeamKind = "medical" | "fire" | "logistics" | "volunteers";
export type TeamStatus = "available" | "busy" | "offline";

export interface Team {
  id: Id;
  name: string;
  kind: TeamKind;
  status: TeamStatus;
  location: GeoPoint;
  members: number;
}

// ---------------------------------------------------------------------------
// Synchronizacja: dziennik zdarzeń
// ---------------------------------------------------------------------------

/** Mapa nazw encji na ich typy; klucze są używane w zdarzeniach i tabelach. */
export interface EntityMap {
  resource: Resource;
  report: Report;
  vote: Vote;
  incident: Incident;
  team: Team;
}

export type EntityName = keyof EntityMap;

/**
 * Jedna zmiana jednej encji. Zdarzenia są niezmienne i idempotentne:
 * to samo `id` przyjęte drugi raz jest ignorowane (np. po ponownej wysyłce
 * albo gdy ta sama paczka dotrze przez QR i przez internet).
 */
export interface SyncEvent<E extends EntityName = EntityName> {
  /** UUID zdarzenia (klucz idempotencji). */
  id: Id;
  entity: E;
  entityId: Id;
  /** create: pełny obiekt w `fields`; update: tylko zmienione pola. */
  op: "create" | "update";
  fields: Partial<EntityMap[E]>;
  /** Znacznik HLC chwili zmiany, wspólny dla wszystkich pól w `fields`. */
  hlc: Hlc;
  /**
   * Tylko dla update: znaczniki HLC pól, które autor widział przed zmianą.
   * Pozwala wykryć równoległą edycję pola krytycznego (patrz CRITICAL_FIELDS).
   */
  base?: Partial<Record<keyof EntityMap[E], Hlc>>;
  deviceId: Id;
  /** Którym kanałem zdarzenie dotarło (ustawia odbiorca). */
  channel: Channel;
}

/** Zdarzenie zapisane na serwerze, z nadanym numerem w dzienniku. */
export interface StoredEvent extends SyncEvent {
  /** Rosnący numer w dzienniku serwera; służy jako kursor `since`. */
  seq: number;
}

/**
 * Pola, których równoległej zmiany nie rozstrzygamy automatycznie (LWW),
 * tylko pokazujemy ekran konfliktu. Pozostałe pola: LWW po HLC.
 */
export const CRITICAL_FIELDS: { [E in EntityName]?: (keyof EntityMap[E])[] } = {
  resource: ["status", "level"],
  incident: ["status", "teamId"],
};

/**
 * Stan encji na urządzeniu: wartości pól + znacznik HLC ostatniej zmiany
 * każdego pola (potrzebne do LWW per pole).
 */
export interface LocalRecord<E extends EntityName = EntityName> {
  entity: E;
  data: EntityMap[E];
  fieldHlc: Partial<Record<keyof EntityMap[E], Hlc>>;
}

/** Konflikt pola krytycznego czekający na decyzję człowieka. */
export interface FieldConflict {
  id: Id;
  entity: EntityName;
  entityId: Id;
  field: string;
  local: { value: unknown; hlc: Hlc; deviceId: Id };
  remote: { value: unknown; hlc: Hlc; deviceId: Id };
  detectedAt: Millis;
}

// ---------------------------------------------------------------------------
// API serwera
// ---------------------------------------------------------------------------

/** POST /sync/push */
export interface PushRequest {
  deviceId: Id;
  events: SyncEvent[];
}

export interface PushResponse {
  /** Id zdarzeń zapisanych (także tych, które serwer już znał). */
  accepted: Id[];
  /** Id zdarzeń odrzuconych przez walidację, z powodem. */
  rejected: { id: Id; reason: string }[];
  /** Najwyższy `seq` w dzienniku po zapisie. */
  cursor: number;
}

/** GET /sync/pull?since=<seq>&limit=<n> */
export interface PullResponse {
  events: StoredEvent[];
  /** Kursor do następnego zapytania (`seq` ostatniego zdarzenia). */
  cursor: number;
  /** true, gdy serwer ma więcej zdarzeń niż `limit`. */
  hasMore: boolean;
}

// ---------------------------------------------------------------------------
// Stałe domenowe (wspólne dla UI i algorytmów)
// ---------------------------------------------------------------------------

/** Waga grupy w priorytecie: zagrożenie życia > zdrowie > infrastruktura > informacja. */
export const SEVERITY_WEIGHT: Record<Severity, number> = {
  life: 4,
  health: 3,
  infrastructure: 2,
  info: 1,
};

export const REPORT_SEVERITY: Record<ReportCategory, Severity> = {
  medical: "life",
  fire: "life",
  trapped: "life",
  flood: "health",
  water: "health",
  power: "infrastructure",
  blocked_road: "infrastructure",
  other: "info",
};

/**
 * Jednoznakowe kody kategorii zgłoszeń do formatów kompaktowych
 * (SMS, QR). Kodów nie wolno zmieniać po starcie demo.
 */
export const REPORT_CATEGORY_CODE: Record<ReportCategory, string> = {
  medical: "M",
  fire: "F",
  trapped: "T",
  flood: "L",
  water: "W",
  power: "P",
  blocked_road: "R",
  other: "O",
};

/** Parametry deduplikacji (T20): ta sama kategoria, promień i okno czasowe. */
export const DEDUP_RADIUS_M = 150;
export const DEDUP_WINDOW_MS = 30 * 60 * 1000;

/** Maksymalna długość opisu: 160 znaków SMS minus ok. 40 na kategorię, współrzędne i liczbę osób, z zapasem. */
export const REPORT_NOTE_MAX = 100;
