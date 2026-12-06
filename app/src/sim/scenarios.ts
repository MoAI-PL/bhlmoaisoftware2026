// Scenariusze symulacji. Współrzędne w metrach względem środka obszaru,
// x rośnie na wschód, y na północ.

export type Role = 'lost' | 'family' | 'walker';

export interface Point {
  x: number;
  y: number;
}

export interface Placement {
  role: Role;
  start: Point;
  // osoba porusza się tylko w tym promieniu od startu (np. dziecko przy dworcu)
  tether?: number;
  speed: number;
  // jazda tam i z powrotem po trasie (tramwaj), z postojami na przystankach
  route?: Point[];
  stops?: number[];
  // skupisko, do którego należy osoba, w bierniku do komunikatu „połączył …”
  cluster?: string;
}

// Obszar scenariusza w metrach względem AREA_CENTER
export interface Area {
  center: Point;
  sizeM: number;
}

export interface Scenario {
  id: string;
  label: string;
  // pokazuje siatkę wszystkich telefonów, nie tylko ślad szukanej osoby
  mesh?: boolean;
  area?: Area;
  // domyślna liczba osób i przyspieszenie dla tego scenariusza
  people?: number;
  speed?: number;
  place(count: number, rand: () => number): Placement[];
}

// Warszawa, Praga-Północ
export const AREA_CENTER = { lat: 52.2545, lon: 21.0405 };
export const AREA_SIZE_M = 1500;
export const WALK_SPEED = 1.4;

// Dworzec Wileński względem środka obszaru
export const STATION: Point = { x: -260, y: 20 };

const METERS_PER_DEG_LAT = 111_320;

export function toLatLon(p: Point): { lat: number; lon: number } {
  const metersPerDegLon = METERS_PER_DEG_LAT * Math.cos((AREA_CENTER.lat * Math.PI) / 180);
  return {
    lat: AREA_CENTER.lat + p.y / METERS_PER_DEG_LAT,
    lon: AREA_CENTER.lon + p.x / metersPerDegLon,
  };
}

export function randomPoint(rand: () => number): Point {
  const half = AREA_SIZE_M / 2;
  return { x: (rand() * 2 - 1) * half, y: (rand() * 2 - 1) * half };
}

function near(center: Point, radius: number, rand: () => number): Point {
  const angle = rand() * Math.PI * 2;
  const r = Math.sqrt(rand()) * radius;
  return { x: center.x + Math.cos(angle) * r, y: center.y + Math.sin(angle) * r };
}

// Rozproszeni po dzielnicy, zgubiona i rodzina w przeciwnych rogach
const scattered: Scenario = {
  id: 'rozproszeni',
  label: 'Ludzie rozproszeni po Pradze',
  place(count, rand) {
    const out: Placement[] = [
      { role: 'lost', start: { x: -500, y: -450 }, tether: 60, speed: 0.6 },
      { role: 'family', start: { x: 520, y: 480 }, tether: 40, speed: 0.6 },
    ];
    for (let i = 2; i < count; i++) out.push({ role: 'walker', start: randomPoint(rand), speed: WALK_SPEED });
    return out;
  },
};

// Tłum wychodzi z dworca, dziecko zostaje przy wejściu, rodzina czeka w punkcie zbiórki
const stationEvacuation: Scenario = {
  id: 'ewakuacja-dworca',
  label: 'Ewakuacja dworca',
  place(count, rand) {
    const out: Placement[] = [
      { role: 'lost', start: near(STATION, 15, rand), tether: 30, speed: 0.5 },
      { role: 'family', start: { x: 600, y: -520 }, tether: 25, speed: 0.5 },
    ];
    for (let i = 2; i < count; i++) out.push({ role: 'walker', start: near(STATION, 120, rand), speed: WALK_SPEED });
    return out;
  },
};

// Punkt w metrach względem AREA_CENTER z prawdziwych współrzędnych
export function fromLatLon(lat: number, lon: number): Point {
  const metersPerDegLon = METERS_PER_DEG_LAT * Math.cos((AREA_CENTER.lat * Math.PI) / 180);
  return { x: (lon - AREA_CENTER.lon) * metersPerDegLon, y: (lat - AREA_CENTER.lat) * METERS_PER_DEG_LAT };
}

function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

// Prawdziwe miejsca (OpenStreetMap): przystanek przy Muzeum Narodowym, Most Poniatowskiego nad Wisłą,
// przystanek na praskim końcu mostu pod PGE Narodowym i sam stadion
export const CITY: Record<'museumStop' | 'bridge' | 'stadiumStop' | 'stadium' | 'stadiumGate', Point> = {
  stadiumGate: { x: 0, y: 0 },
  museumStop: fromLatLon(52.23169, 21.02477),
  bridge: fromLatLon(52.23565, 21.03829),
  stadiumStop: fromLatLon(52.23678, 21.0445),
  stadium: fromLatLon(52.23944, 21.04556),
};
// wyjście z trybun w stronę ronda, na skraju stadionu
CITY.stadiumGate = lerp(CITY.stadium, CITY.stadiumStop, 0.4);

// środek obszaru między przystankami i punkty względem niego (zachód to lewy brzeg Wisły)
const CITY_CENTER = lerp(CITY.museumStop, CITY.stadiumStop, 0.5);
const around = (dx: number, dy: number): Point => ({ x: CITY_CENTER.x + dx, y: CITY_CENTER.y + dy });

export const TRAM_SPEED = 7;
export const STADIUM_RADIUS = 130;

// Miasto w czasie alarmu: ludzie w skupiskach po obu stronach Wisły, tramwaj jedzie przez most
// pod stadion. Szukana osoba czeka na przystanku przy Muzeum, rodzina jest na meczu na trybunie
// od strony mostu (ślad może zrobić najwyżej 10 skoków, jak w protokole).
const cityAlarm: Scenario = {
  id: 'miasto-alarm',
  label: 'Miasto w czasie alarmu',
  mesh: true,
  area: { center: CITY_CENTER, sizeM: 2000 },
  people: 600,
  speed: 10,
  place(count, rand) {
    const out: Placement[] = [
      { role: 'lost', start: near(CITY.museumStop, 10, rand), tether: 12, speed: 0.4, cluster: 'przystanek przy Muzeum' },
      { role: 'family', start: near(lerp(CITY.stadium, CITY.stadiumStop, 0.42), 12, rand), tether: 4, speed: 0.3, cluster: 'stadion' },
    ];
    const route = [CITY.museumStop, CITY.bridge, CITY.stadiumStop];
    const add = (n: number, make: () => Placement) => {
      for (let i = 0; i < n && out.length < count; i++) out.push(make());
    };
    const rest = count - out.length;
    // kilka osób w tramwaju rusza z przystanku przy Muzeum
    add(6, () => ({ role: 'walker', start: near(CITY.museumStop, 2, rand), speed: TRAM_SPEED, route, stops: [0, 2], cluster: 'tramwaj' }));
    add(Math.round(rest * 0.45), () => ({ role: 'walker', start: near(CITY.stadium, STADIUM_RADIUS, rand), tether: 4, speed: 0.3, cluster: 'stadion' }));
    // kibice idą szeroką ławą od trybun na przystanek pod stadionem
    add(Math.round(rest * 0.1), () => {
      const p = lerp(CITY.stadiumGate, CITY.stadiumStop, rand());
      return { role: 'walker', start: near(p, 12, rand), tether: 8, speed: 0.8, cluster: 'stadion' };
    });
    add(Math.round(rest * 0.05), () => ({ role: 'walker', start: near(CITY.stadiumStop, 18, rand), tether: 6, speed: 0.5, cluster: 'stadion' }));
    add(Math.round(rest * 0.05), () => ({ role: 'walker', start: near(CITY.museumStop, 18, rand), tether: 6, speed: 0.5, cluster: 'przystanek przy Muzeum' }));
    // inne skupiska, do których tramwaj nie dojeżdża
    const others: [Point, number, string][] = [
      [around(-750, 350), 0.08, 'szkołę'],
      [around(850, -350), 0.08, 'osiedle'],
      [around(-300, -700), 0.06, 'schron'],
    ];
    for (const [c, share, label] of others) {
      add(Math.round(rest * share), () => ({ role: 'walker', start: near(c, 60, rand), tether: 15, speed: 0.6, cluster: label }));
    }
    // reszta to ludzie na ulicach w małych grupkach po obu stronach rzeki
    const streets = [around(-850, -250), around(-550, -650), around(750, -700), around(-250, 450)];
    let k = 0;
    while (out.length < count) {
      const c = streets[k++ % streets.length];
      out.push({ role: 'walker', start: near(c, 120, rand), tether: 40, speed: 1.2, cluster: 'ulicę' });
    }
    return out;
  },
};

export const SCENARIOS: Scenario[] = [scattered, stationEvacuation, cityAlarm];

export const DEFAULT_AREA: Area = { center: { x: 0, y: 0 }, sizeM: AREA_SIZE_M };

export function scenarioById(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? scattered;
}
