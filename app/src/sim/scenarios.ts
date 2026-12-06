// Scenariusze symulacji. Współrzędne w metrach względem środka obszaru,
// x rośnie na wschód, y na północ.
import { dist as distance, dwellTime, findPlace, getCity, pickPlace, spotIn } from './crowd.ts';
import type { Walker } from './crowd.ts';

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
  // chodzi po prawdziwych chodnikach (scenariusz ze skupiskami)
  walker?: Walker;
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
  // ludzie chodzą po ulicach z OpenStreetMap i zatrzymują się w prawdziwych miejscach
  streets?: boolean;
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

export const CLUSTERS_AREA_M = 760;
export const CLUSTERS_HEIGHT_M = 420;

// Udział ludzi, którzy na starcie stoją w jakimś miejscu; reszta jest w drodze
const DWELLING_AT_START = 0.72;

// Skupiska ludzi w mieście: okolice Dworca Wileńskiego z prawdziwymi ulicami i miejscami z OpenStreetMap.
// Ludzie chodzą chodnikami, często parami albo trójkami, zatrzymują się na przystankach, w sklepach,
// szkołach i na placach zabaw, a po kilku minutach idą gdzie indziej. Tak ślad przechodzi między skupiskami.
// Szukana osoba czeka przy dworcu, rodzina na Skwerze Markowska, ok. 500 m dalej.
const clusters: Scenario = {
  id: 'skupiska',
  label: 'Skupiska ludzi w mieście',
  mesh: true,
  streets: true,
  area: { center: { x: 0, y: 0 }, sizeM: CLUSTERS_AREA_M, heightM: CLUSTERS_HEIGHT_M },
  people: 220,
  speed: 20,
  place(count, rand) {
    const { graph, places } = getCity();
    const lostPlace = findPlace(places, (p) => p.kind === 'station' && p.label.startsWith('Dworzec'), { x: -320, y: -80 });
    const familyPlace = findPlace(places, (p) => p.kind === 'park', { x: 191, y: 21 });

    const staying = (place: typeof lostPlace, radius: number): Walker => ({
      activity: { mode: 'dwell', place, leaveAt: Infinity, spot: spotIn(place, graph, rand, radius), pauseUntil: 0 },
      side: 0,
      speed: 0.5,
      leader: null,
      lag: 0,
      stays: true,
    });
    const out: Placement[] = [
      { role: 'lost', start: spotIn(lostPlace, graph, rand, 4), speed: 0.5, cluster: lostPlace.accusative, walker: staying(lostPlace, 4) },
      { role: 'family', start: spotIn(familyPlace, graph, rand, 4), speed: 0.5, cluster: familyPlace.accusative, walker: staying(familyPlace, 3) },
    ];

    while (out.length < count) {
      // pojedynczo, parami albo w trójkę; grupa ma wspólny cel i tempo przewodnika
      const r = rand();
      const size = Math.min(count - out.length, r < 0.55 ? 1 : r < 0.88 ? 2 : 3);
      // starsi i dzieci idą wolniej, ale grupa zawsze tempem przewodnika
      const speed = rand() < 0.12 ? 0.9 + rand() * 0.2 : 1.15 + rand() * 0.45;
      const leaderId = out.length;
      const dwelling = rand() < DWELLING_AT_START;
      const from = pickPlace(places, rand);

      for (let k = 0; k < size; k++) {
        // ludzie trzymają się prawej strony chodnika, grupa idzie obok siebie
        const side = (rand() < 0.75 ? -1 : 1) * (1.5 + k * 1.1 + rand() * 0.8);
        const walker: Walker = {
          activity: { mode: 'dwell', place: from, leaveAt: 0, spot: { x: 0, y: 0 }, pauseUntil: 0 },
          side,
          speed,
          leader: k === 0 ? null : leaderId,
          lag: k === 0 ? 0 : 0.6 + rand() * 1.2,
          stays: false,
        };
        let start: Point;
        if (dwelling) {
          const spot = spotIn(from, graph, rand);
          // na starcie każdy jest w innym momencie postoju, żeby nie ruszyli wszyscy naraz
          const leaveAt = k === 0 ? rand() * dwellTime(from, rand) : Infinity;
          walker.activity = { mode: 'dwell', place: from, leaveAt, spot, pauseUntil: rand() * 20 };
          start = k === 0 ? spot : { x: spot.x + (rand() - 0.5) * 2, y: spot.y + (rand() - 0.5) * 2 };
        } else {
          const to = pickPlace(places, rand, from);
          const path = graph.path(from.node, to.node);
          path.push(spotIn(to, graph, rand));
          // w drodze, gdzieś w połowie trasy
          const seg = Math.floor(rand() * Math.max(1, path.length - 1));
          const segLen = distance(path[seg], path[Math.min(seg + 1, path.length - 1)]);
          const along = Math.max(0, rand() * segLen - k * 1.2);
          walker.activity = { mode: 'walk', to, path, seg, along };
          start = path[seg];
        }
        out.push({
          role: 'walker',
          start,
          speed,
          cluster: walker.activity.mode === 'dwell' ? from.accusative : 'ulicę',
          walker,
        });
      }
    }
    return out;
  },
};

export const SCENARIOS: Scenario[] = [scattered, stationEvacuation, clusters];

export const DEFAULT_AREA: Area = { center: { x: 0, y: 0 }, sizeM: AREA_SIZE_M };

export function scenarioById(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? scattered;
}
