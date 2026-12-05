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
}

export interface Scenario {
  id: string;
  label: string;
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

export const SCENARIOS: Scenario[] = [scattered, stationEvacuation];

export function scenarioById(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? scattered;
}
