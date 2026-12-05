// Dane scenariusza demo: blackout na Pradze-Północ, sieć komórkowa przeciążona.
// Czasy liczymy wstecz od `now`, więc świeżość punktów i okna deduplikacji
// wyglądają tak samo przy każdym uruchomieniu. Opis scenariusza: docs/scenario.md
import type {
  Channel,
  Checkin,
  EntityName,
  Id,
  MedicalDevice,
  Outage,
  Patient,
  Report,
  ReportCategory,
  Resource,
  ResourceCategory,
  ResourceStatus,
  SyncEvent,
  Team,
  TeamKind,
  TeamStatus,
  Supply,
  Visit,
  Vote,
} from '../types';
import { formatHlc } from '../hlc';

export const SEED_DEVICE = 'seed';

export interface Scenario {
  resources: Resource[];
  teams: Team[];
  reports: Report[];
  votes: Vote[];
  checkins: Checkin[];
  patients: Patient[];
  visits: Visit[];
  outages: Outage[];
}

const MIN = 60_000;

export function seedScenario(now = Date.now()): Scenario {
  const ago = (minutes: number) => now - minutes * MIN;

  const resource = (
    id: string,
    category: ResourceCategory,
    name: string,
    [lat, lng]: [number, number],
    status: ResourceStatus,
    checkedMinAgo: number,
    extra: Partial<Pick<Resource, 'level' | 'capacity' | 'note'>> = {},
  ): Resource => ({
    id: `res-${id}`,
    category,
    name,
    location: { lat, lng },
    status,
    level: extra.level ?? null,
    capacity: extra.capacity ?? null,
    note: extra.note ?? '',
    checkedAt: ago(checkedMinAgo),
    updatedBy: SEED_DEVICE,
  });

  const team = (
    id: string,
    name: string,
    kind: TeamKind,
    status: TeamStatus,
    [lat, lng]: [number, number],
    members: number,
    supplies: Supply[] = [],
  ): Team => ({ id: `team-${id}`, name, kind, status, location: { lat, lng }, members, supplies });

  const report = (
    id: string,
    category: ReportCategory,
    [lat, lng]: [number, number],
    minAgo: number,
    reporterId: string,
    note: string,
    opts: { people?: number; vulnerable?: boolean; channel?: Channel } = {},
  ): Report => ({
    id: `rep-${id}`,
    category,
    location: { lat, lng },
    people: opts.people ?? 1,
    vulnerable: opts.vulnerable ?? false,
    note,
    reporterId,
    createdAt: ago(minAgo),
    channel: opts.channel ?? 'online',
    incidentId: null,
  });

  const vote = (reportId: string, verdict: Vote['verdict'], voterId: string, minAgo: number, at: [number, number] | null): Vote => ({
    id: `vote-${reportId}-${voterId}`,
    reportId: `rep-${reportId}`,
    verdict,
    voterId,
    createdAt: ago(minAgo),
    location: at ? { lat: at[0], lng: at[1] } : null,
  });

  const resources: Resource[] = [
    // woda
    resource('water-hallera', 'water', 'Beczkowóz, pl. Hallera', [52.2612, 21.0368], 'available', 8, { level: 70 }),
    resource('water-zabkowska', 'water', 'Punkt wody, ul. Ząbkowska 27', [52.2519, 21.0418], 'limited', 22, { level: 15, note: 'Kolejka ok. 40 osób' }),
    resource('water-konopacka', 'water', 'Beczkowóz, ul. Konopacka', [52.2598, 21.0442], 'available', 35, { level: 90 }),
    resource('water-strzelecka', 'water', 'Studnia oligoceńska, ul. Strzelecka', [52.2633, 21.0405], 'available', 140),
    resource('water-wilenska', 'water', 'Wydawanie butelek, Dworzec Wileński', [52.2551, 21.0342], 'unavailable', 15, { note: 'Zapas się skończył, dowóz ok. 18:00' }),
    // agregaty (agregat przy Wileńskiej jest bohaterem demo konfliktu)
    resource('gen-wilenska', 'generator', 'Agregat, Dworzec Wileński', [52.2546, 21.0352], 'available', 3, { level: 40 }),
    resource('gen-szpital', 'generator', 'Agregat, Szpital Praski', [52.2491, 21.0329], 'available', 10, { level: 65 }),
    resource('gen-stalowa', 'generator', 'Agregat, ul. Stalowa 29', [52.2607, 21.0387], 'limited', 50, { level: 18, note: 'Paliwa na ok. 3 h' }),
    resource('gen-szkola', 'generator', 'Agregat, szkoła ul. Otwocka', [52.2589, 21.0428], 'unavailable', 75, { level: 0, note: 'Awaria, czeka na serwis' }),
    // ładowanie telefonów
    resource('charge-bazar', 'charging', 'Ładowanie telefonów, Bazar Różyckiego', [52.2508, 21.0392], 'available', 20),
    resource('charge-biblioteka', 'charging', 'Ładowanie, biblioteka ul. Okrzei', [52.2478, 21.0402], 'limited', 40, { note: '6 gniazd, kolejka' }),
    resource('charge-centrum', 'charging', 'Ładowanie, Centrum Praskie Koneser', [52.2522, 21.0454], 'available', 12),
    resource('charge-hallera', 'charging', 'Ładowanie, dom kultury pl. Hallera', [52.2618, 21.0352], 'unknown', 260),
    // apteki
    resource('pharm-targowa', 'pharmacy', 'Apteka, ul. Targowa 59', [52.2531, 21.0383], 'unavailable', 190, { note: 'Zamknięta, brak prądu' }),
    resource('pharm-11listopada', 'pharmacy', 'Apteka, ul. 11 Listopada', [52.2601, 21.0328], 'available', 25),
    resource('pharm-jagiellonska', 'pharmacy', 'Apteka, ul. Jagiellońska', [52.2560, 21.0300], 'limited', 55, { note: 'Tylko leki na receptę papierową' }),
    resource('pharm-brzeska', 'pharmacy', 'Apteka, ul. Brzeska', [52.2502, 21.0430], 'unknown', 300),
    // schronienie i ciepło
    resource('shelter-otwocka', 'shelter', 'Punkt ciepła, szkoła ul. Otwocka', [52.2585, 21.0420], 'available', 12, { capacity: 120 }),
    resource('shelter-kosciol', 'shelter', 'Punkt ciepła, parafia ul. Kawęczyńska', [52.2560, 21.0470], 'available', 30, { capacity: 60 }),
    resource('shelter-hala', 'shelter', 'Hala sportowa, ul. Szwedzka', [52.2635, 21.0480], 'limited', 45, { capacity: 200, note: 'Zostało ok. 20 miejsc' }),
    resource('shelter-ratuszowa', 'shelter', 'Punkt ciepła, ul. Ratuszowa', [52.2565, 21.0255], 'unavailable', 95, { capacity: 80, note: 'Brak ogrzewania' }),
    // pomoc medyczna
    resource('hosp-praski', 'hospital', 'Szpital Praski, izba przyjęć', [52.2487, 21.0322], 'limited', 25, { level: 55, note: 'Działa na agregacie' }),
    resource('hosp-polowy', 'hospital', 'Szpital polowy, Park Praski', [52.2470, 21.0265], 'available', 6, { level: 80, capacity: 40 }),
    resource('hosp-przychodnia', 'hospital', 'Przychodnia, ul. Kłopotowskiego', [52.2565, 21.0325], 'limited', 60, { note: 'Tylko nagłe przypadki' }),
    resource('hosp-punkt', 'hospital', 'Punkt medyczny PCK, ul. Wileńska', [52.2556, 21.0372], 'available', 18),
    // żywność
    resource('food-floriana', 'food', 'Wydawanie posiłków, parafia św. Floriana', [52.2524, 21.0336], 'unknown', 300),
    resource('food-bazar', 'food', 'Jadłodzielnia, Bazar Różyckiego', [52.2511, 21.0398], 'available', 14),
    resource('food-markowska', 'food', 'Bank żywności, ul. Markowska', [52.2546, 21.0420], 'limited', 70, { note: 'Tylko suchy prowiant' }),
    resource('food-inzynierska', 'food', 'Kuchnia polowa, ul. Inżynierska', [52.2577, 21.0398], 'available', 9),
    resource('food-namyslowska', 'food', 'Wydawanie posiłków, ul. Namysłowska', [52.2668, 21.0380], 'unavailable', 130),
  ];

  const teams: Team[] = [
    team('med-1', 'Zespół ratownictwa P1', 'medical', 'available', [52.2489, 21.0325], 2, ['oxygen', 'transport']),
    team('med-2', 'Zespół ratownictwa P2', 'medical', 'busy', [52.2600, 21.0400], 2, ['oxygen', 'transport']),
    team('fire-1', 'JRG Praga', 'fire', 'available', [52.2535, 21.0290], 6, ['generator', 'battery']),
    team('log-1', 'Logistyka: beczkowóz 1', 'logistics', 'available', [52.2612, 21.0368], 2),
    team('log-2', 'Logistyka: paliwo do agregatów', 'logistics', 'available', [52.2546, 21.0352], 2, ['generator']),
    team('vol-1', 'Wolontariusze Praga 1', 'volunteers', 'available', [52.2585, 21.0420], 5, ['battery']),
    team('oxy-1', 'Dostawca tlenu: butle', 'logistics', 'available', [52.2530, 21.0350], 2, ['oxygen']),
    team('pck-1', 'PCK: baterie i powerbanki', 'volunteers', 'available', [52.2556, 21.0372], 3, ['battery']),
  ];

  // 20 zgłoszeń. Klastry (ta sama kategoria, < 150 m, < 30 min) dedup powinien złączyć w incydenty.
  const zab: [number, number] = [52.2516, 21.0427];
  const stal: [number, number] = [52.2604, 21.0392];
  const reports: Report[] = [
    // A: brak wody przy Ząbkowskiej, 5 niezależnych osób → wiarygodny incydent
    report('a1', 'water', [52.2516, 21.0427], 28, 'dev-a1', 'Nie ma wody w kranach od rana', { people: 4 }),
    report('a2', 'water', [52.2519, 21.0433], 24, 'dev-a2', 'Brak wody, cały blok Ząbkowska 13', { people: 30 }),
    report('a3', 'water', [52.2512, 21.0421], 19, 'dev-a3', 'Starsza sąsiadka bez wody i leków', { people: 1, vulnerable: true, channel: 'sms' }),
    report('a4', 'water', [52.2521, 21.0424], 13, 'dev-a4', 'Brak wody, dzieci w domu', { people: 5, vulnerable: true }),
    report('a5', 'water', [52.2514, 21.0431], 7, 'dev-a5', 'Woda nie leci, punkt przy Ząbkowskiej ma kolejkę', { people: 2, channel: 'qr' }),
    // B: koncentrator tlenu bez prądu, ul. Stalowa → zagrożenie życia, potwierdzone
    report('b1', 'medical', [52.2604, 21.0392], 22, 'dev-b1', 'Tata na tlenie, koncentrator bez prądu', { vulnerable: true }),
    report('b2', 'medical', [52.2607, 21.0389], 17, 'dev-b2', 'Sąsiad potrzebuje prądu do tlenu, Stalowa 40', { vulnerable: true, channel: 'sms' }),
    report('b3', 'medical', [52.2601, 21.0396], 9, 'dev-b3', 'Starszy pan duszno, brak prądu', { vulnerable: true }),
    // C: „pożar” przy ZOO dwa razy z jednego telefonu, zaprzeczony na miejscu → podejrzane
    report('c1', 'fire', [52.2577, 21.0240], 16, 'dev-spam', 'POŻAR!!! wszystko się pali', { people: 50 }),
    report('c2', 'fire', [52.2579, 21.0243], 14, 'dev-spam', 'Pożar przy ZOO, szybko', { people: 50 }),
    // D: drzewo na Targowej, dwie osoby
    report('d1', 'blocked_road', [52.2513, 21.0395], 26, 'dev-d1', 'Drzewo na jezdni, Targowa przy Ząbkowskiej', { people: 0 }),
    report('d2', 'blocked_road', [52.2515, 21.0399], 21, 'dev-d2', 'Targowa zablokowana, karetka nie przejedzie', { people: 0 }),
    // E: brak prądu, winda stoi, pl. Hallera
    report('e1', 'power', [52.2615, 21.0360], 29, 'dev-e1', 'Winda stoi, 10 piętro, osoba na wózku', { vulnerable: true }),
    report('e2', 'power', [52.2617, 21.0364], 23, 'dev-e2', 'Brak prądu w bloku pl. Hallera 5', { people: 60 }),
    report('e3', 'power', [52.2612, 21.0358], 11, 'dev-e3', 'Cały blok bez prądu, zimno', { people: 40 }),
    // F: brak wody 400 m od klastra A, poza promieniem → osobny incydent
    report('f1', 'water', [52.2548, 21.0440], 18, 'dev-f1', 'Brak wody, ul. Kawęczyńska', { people: 3 }),
    // pojedyncze, wiarygodne
    report('g1', 'flood', [52.2572, 21.0402], 33, 'dev-g1', 'Zalana piwnica, pompa nie działa bez prądu', { people: 0 }),
    report('h1', 'trapped', [52.2563, 21.0318], 6, 'dev-h1', 'Dwie osoby w windzie, Kłopotowskiego 22', { people: 2 }),
    report('i1', 'other', [52.2553, 21.0347], 31, 'dev-i1', 'Przy Wileńskiej rozdają wodę i koce', { people: 0 }),
    // J: „wybuch gazu” z tego samego telefonu co C, dwa zaprzeczenia → fałszywy alarm
    report('j1', 'medical', [52.2490, 21.0450], 4, 'dev-spam', 'Wybuch gazu, 50 rannych!!!', { people: 50 }),
  ];

  const votes: Vote[] = [
    vote('a2', 'confirm', 'vol-1', 15, zab),
    vote('a4', 'confirm', 'vol-2', 9, zab),
    vote('b1', 'confirm', 'vol-3', 12, stal),
    vote('b3', 'confirm', 'vol-1', 5, stal),
    vote('d1', 'confirm', 'vol-2', 20, [52.2514, 21.0397]),
    vote('c1', 'deny', 'vol-3', 10, [52.2578, 21.0245]),
    vote('j1', 'deny', 'vol-1', 3, [52.2492, 21.0448]),
    vote('j1', 'deny', 'vol-4', 2, [52.2489, 21.0452]),
  ];

  const checkin = (id: string, [lat, lng]: [number, number], people: number, minAgo: number): Checkin => ({
    id: `dev-${id}`,
    location: { lat, lng },
    people,
    createdAt: ago(minAgo),
    channel: 'online',
  });

  // Kwartał przy Strzeleckiej meldował się 3 h temu, potem ucichł: to pokazuje mapa ciszy.
  const checkins: Checkin[] = [
    checkin('safe-1', [52.2558, 21.0360], 3, 12),
    checkin('safe-2', [52.2605, 21.0375], 2, 25),
    checkin('safe-3', [52.2520, 21.0405], 4, 40),
    checkin('safe-4', [52.2510, 21.0335], 1, 8),
    checkin('quiet-1', [52.2648, 21.0418], 2, 190),
    checkin('quiet-2', [52.2652, 21.0424], 5, 175),
    checkin('quiet-3', [52.2646, 21.0429], 1, 200),
  ];

  // Oddech: blackout od 95 min, 12 osób na sprzęcie. Kto nie nacisnął „Prąd zgasł”,
  // a mieszka w obszarze, dostaje szacunek od początku awarii.
  const outages: Outage[] = [
    { id: 'outage-praga', name: 'Praga-Północ', center: { lat: 52.256, lng: 21.038 }, radiusM: 1200, startedAt: ago(95), endedAt: null },
  ];

  const patient = (
    id: string,
    name: string,
    address: string,
    [lat, lng]: [number, number],
    device: MedicalDevice,
    batteryMin: number,
    backupMin: number,
    state: { offMinAgo?: number; pct?: [number, number]; urgent?: boolean; seenMinAgo: number; access?: string },
  ): Patient => ({
    id: `pat-${id}`,
    name,
    address,
    location: { lat, lng },
    access: state.access ?? '',
    device,
    batteryMin,
    backupMin,
    powerOffAt: state.offMinAgo === undefined ? null : ago(state.offMinAgo),
    batteryPct: state.pct ? state.pct[0] : null,
    batteryAt: state.pct ? ago(state.pct[1]) : null,
    urgent: state.urgent ?? false,
    lastSeenAt: ago(state.seenMinAgo),
    registeredAt: ago(60 * 24 * 30),
  });

  const patients: Patient[] = [
    patient('jan', 'Pan Jan', 'ul. Stalowa 40 m. 12', [52.2606, 21.0391], 'ventilator', 240, 0, {
      offMinAgo: 90, pct: [25, 10], seenMinAgo: 10, access: '4 piętro, winda nie działa, domofon 12',
    }),
    patient('halina', 'Pani Halina', 'ul. Ząbkowska 13 m. 4', [52.2518, 21.0429], 'oxygen', 0, 120, {
      offMinAgo: 85, urgent: true, seenMinAgo: 3, access: 'parter, drzwi otworzy córka',
    }),
    patient('kazimierz', 'Pan Kazimierz', 'ul. Strzelecka 30 m. 7', [52.2636, 21.0410], 'oxygen', 0, 60, {
      seenMinAgo: 300, access: '2 piętro, mieszka sam',
    }),
    patient('zofia', 'Pani Zofia', 'ul. Kawęczyńska 8 m. 21', [52.2552, 21.0445], 'suction', 60, 60, { offMinAgo: 80, seenMinAgo: 15 }),
    patient('krystyna', 'Pani Krystyna', 'ul. 11 Listopada 15 m. 3', [52.2598, 21.0335], 'oxygen', 0, 120, {
      offMinAgo: 90, seenMinAgo: 8, access: '1 piętro',
    }),
    patient('wanda', 'Pani Wanda', 'ul. Inżynierska 3 m. 9', [52.2580, 21.0402], 'ventilator', 180, 0, {
      seenMinAgo: 600, access: '3 piętro, klucz u sąsiadki z m. 10',
    }),
    patient('marek', 'Pan Marek', 'ul. Targowa 70 m. 5', [52.2535, 21.0390], 'oxygen', 0, 240, { offMinAgo: 92, seenMinAgo: 20 }),
    patient('tadeusz', 'Pan Tadeusz', 'ul. Brzeska 22 m. 14', [52.2500, 21.0428], 'ventilator', 480, 0, { offMinAgo: 88, seenMinAgo: 25 }),
    patient('irena', 'Pani Irena', 'ul. Okrzei 5 m. 2', [52.2483, 21.0398], 'feeding_pump', 480, 0, { offMinAgo: 75, seenMinAgo: 22 }),
    patient('stefan', 'Pan Stefan', 'ul. Jagiellońska 50 m. 8', [52.2565, 21.0300], 'oxygen', 0, 120, { offMinAgo: 94, seenMinAgo: 40 }),
    patient('ryszard', 'Pan Ryszard', 'ul. Szwedzka 12 m. 6', [52.2628, 21.0470], 'oxygen', 120, 120, { offMinAgo: 60, seenMinAgo: 12 }),
    // poza obszarem blackoutu: ma prąd, sztab widzi go na końcu listy
    patient('barbara', 'Pani Barbara', 'ul. Namysłowska 8 m. 1', [52.2668, 21.0262], 'ventilator', 360, 0, { seenMinAgo: 50 }),
  ];

  const visits: Visit[] = [
    {
      id: 'visit-krystyna',
      patientId: 'pat-krystyna',
      teamId: 'team-med-2',
      status: 'en_route',
      bring: ['oxygen', 'battery'],
      etaAt: ago(-6),
      outcome: null,
      createdAt: ago(12),
      updatedAt: ago(10),
    },
    {
      id: 'visit-stefan',
      patientId: 'pat-stefan',
      teamId: 'team-fire-1',
      status: 'done',
      bring: ['generator'],
      etaAt: ago(55),
      outcome: 'powered',
      createdAt: ago(70),
      updatedAt: ago(40),
    },
  ];

  return { resources, teams, reports, votes, checkins, patients, visits, outages };
}

/**
 * Scenariusz jako zdarzenia `create`, gotowe do wysłania przez /sync/push
 * albo zapisania w bazie lokalnej. Id zdarzeń są stałe, więc ponowne
 * wgranie tego samego scenariusza nic nie dubluje.
 */
export function seedEvents(now = Date.now()): SyncEvent[] {
  const s = seedScenario(now);
  const all: [EntityName, { id: Id }, Channel][] = [
    ...s.resources.map((r) => ['resource', r, 'online'] as [EntityName, Resource, Channel]),
    ...s.teams.map((t) => ['team', t, 'online'] as [EntityName, Team, Channel]),
    ...s.reports.map((r) => ['report', r, r.channel] as [EntityName, Report, Channel]),
    ...s.votes.map((v) => ['vote', v, 'online'] as [EntityName, Vote, Channel]),
    ...s.checkins.map((c) => ['checkin', c, c.channel] as [EntityName, Checkin, Channel]),
    ...s.outages.map((o) => ['outage', o, 'online'] as [EntityName, Outage, Channel]),
    ...s.patients.map((p) => ['patient', p, 'online'] as [EntityName, Patient, Channel]),
    ...s.visits.map((v) => ['visit', v, 'online'] as [EntityName, Visit, Channel]),
  ];

  return all.map(([entity, data, channel], i) => ({
    id: `seed:${entity}:${data.id}`,
    entity,
    entityId: data.id,
    op: 'create',
    fields: data,
    // Stały, najstarszy możliwy znacznik: każdy telefon wgrywa scenariusz o innej
    // porze, a każda prawdziwa zmiana ma wygrać ze scenariuszem i nie dawać fałszywych konfliktów.
    hlc: formatHlc({ ms: 0, counter: i }, SEED_DEVICE),
    deviceId: SEED_DEVICE,
    channel,
  }));
}
