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
  // wysokość obszaru, gdy jest prostokątny (domyślnie kwadrat sizeM × sizeM)
  heightM?: number;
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

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Nazwy skupisk w bierniku do komunikatu „Przechodzień połączył …”
const CLUSTER_NAMES = ['przystanek', 'szkołę', 'schron', 'sklep', 'park', 'osiedle'];
export const CLUSTERS_AREA_M = 760;
export const CLUSTERS_HEIGHT_M = 420;

// Skupiska ludzi w mieście: kilka skupisk w losowych miejscach, między nimi chodzą przechodnie.
// Obszar jest szerszy niż wyższy, żeby na ekranie 16:9 mapa była blisko i było widać połączenia.
// Szukana osoba jest w jednym skupisku, rodzina w najdalszym (ślad może zrobić najwyżej 10 skoków).
const clusters: Scenario = {
  id: 'skupiska',
  label: 'Skupiska ludzi w mieście',
  mesh: true,
  area: { center: { x: 0, y: 0 }, sizeM: CLUSTERS_AREA_M, heightM: CLUSTERS_HEIGHT_M },
  people: 220,
  speed: 20,
  place(count, rand) {
    const halfX = CLUSTERS_AREA_M / 2 - 60;
    const halfY = CLUSTERS_HEIGHT_M / 2 - 50;
    const centers: Point[] = [];
    for (let tries = 0; centers.length < CLUSTER_NAMES.length && tries < 2000; tries++) {
      const c = { x: (rand() * 2 - 1) * halfX, y: (rand() * 2 - 1) * halfY };
      if (centers.every((o) => dist(o, c) > 140)) centers.push(c);
    }
    const lostAt = 0;
    let familyAt = 1;
    centers.forEach((c, i) => {
      if (dist(c, centers[lostAt]) > dist(centers[familyAt], centers[lostAt])) familyAt = i;
    });
    const name = (i: number) => CLUSTER_NAMES[i];
    const out: Placement[] = [
      { role: 'lost', start: near(centers[lostAt], 8, rand), tether: 6, speed: 0.4, cluster: name(lostAt) },
      { role: 'family', start: near(centers[familyAt], 8, rand), tether: 4, speed: 0.3, cluster: name(familyAt) },
    ];
    const rest = count - out.length;
    // przechodnie: chodzą po całym obszarze i przenoszą ślad między skupiskami
    const walkers = Math.max(3, Math.round(rest * 0.16));
    for (let i = 0; i < walkers; i++) {
      out.push({ role: 'walker', start: near({ x: 0, y: 0 }, halfY, rand), tether: CLUSTERS_AREA_M, speed: 1.4, cluster: 'ulicę' });
    }
    // reszta w skupiskach o losowej wielkości i promieniu
    const weights = centers.map(() => 0.6 + rand() * 0.8);
    const radii = centers.map(() => 26 + rand() * 22);
    const total = weights.reduce((a, b) => a + b, 0);
    let k = 0;
    while (out.length < count) {
      // losowanie skupiska według wag
      let r = rand() * total;
      k = 0;
      while (k < weights.length - 1 && r > weights[k]) r -= weights[k++];
      out.push({ role: 'walker', start: near(centers[k], radii[k], rand), tether: 10, speed: 0.5, cluster: name(k) });
    }
    return out;
  },
};

export const SCENARIOS: Scenario[] = [scattered, stationEvacuation, clusters];

export const DEFAULT_AREA: Area = { center: { x: 0, y: 0 }, sizeM: AREA_SIZE_M };

export function scenarioById(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? scattered;
}
