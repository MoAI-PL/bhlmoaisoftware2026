// Ruch ludzi po prawdziwych chodnikach: dokąd kto idzie, którędy i jak długo zostaje na miejscu.
// Czysty TypeScript, losowanie tylko przez przekazane rand(), żeby ten sam seed dawał ten sam przebieg.
import { OSM_PLACES, STREET_EDGES, STREET_NODES } from './streets.ts';
import type { Point } from './scenarios.ts';

// Miejsce, gdzie ludzie się zatrzymują: przystanek, sklep, szkoła, plac zabaw
export interface Place {
  id: number;
  kind: string;
  // nazwa na mapie, np. „Galeria Wileńska” albo „przystanek”
  label: string;
  // w bierniku do komunikatu „Przechodzień połączył …”
  accusative: string;
  center: Point;
  // węzeł chodnika, z którego się tu wchodzi
  node: number;
  // jak daleko od środka ludzie stoją i chodzą
  radius: number;
  // ile sekund zostają (od, do)
  dwell: readonly [number, number];
  // jak chętnie ludzie tu idą
  weight: number;
}

interface PlaceKind {
  label: string;
  accusative: string;
  radius: number;
  dwell: readonly [number, number];
  weight: number;
}

const MIN = 60;

// Zachowanie zależnie od rodzaju miejsca: na przystanku czeka się kilka minut, na placu zabaw dłużej
const KINDS: Record<string, PlaceKind> = {
  bus_stop: { label: 'przystanek', accusative: 'przystanek', radius: 6, dwell: [1 * MIN, 6 * MIN], weight: 3 },
  tram_stop: { label: 'przystanek', accusative: 'przystanek', radius: 7, dwell: [1 * MIN, 6 * MIN], weight: 3 },
  platform: { label: 'przystanek', accusative: 'przystanek', radius: 7, dwell: [1 * MIN, 6 * MIN], weight: 2 },
  station: { label: 'dworzec', accusative: 'dworzec', radius: 14, dwell: [2 * MIN, 8 * MIN], weight: 4 },
  mall: { label: 'galeria', accusative: 'galerię', radius: 14, dwell: [4 * MIN, 15 * MIN], weight: 4 },
  supermarket: { label: 'sklep', accusative: 'sklep', radius: 8, dwell: [3 * MIN, 10 * MIN], weight: 3 },
  convenience: { label: 'sklep', accusative: 'sklep', radius: 5, dwell: [1 * MIN, 4 * MIN], weight: 1.5 },
  school: { label: 'szkoła', accusative: 'szkołę', radius: 12, dwell: [8 * MIN, 25 * MIN], weight: 3 },
  kindergarten: { label: 'żłobek', accusative: 'żłobek', radius: 8, dwell: [5 * MIN, 15 * MIN], weight: 1.5 },
  playground: { label: 'plac zabaw', accusative: 'plac zabaw', radius: 10, dwell: [6 * MIN, 20 * MIN], weight: 1.5 },
  park: { label: 'skwer', accusative: 'skwer', radius: 16, dwell: [5 * MIN, 18 * MIN], weight: 2 },
  pitch: { label: 'boisko', accusative: 'boisko', radius: 14, dwell: [8 * MIN, 25 * MIN], weight: 1.5 },
  pharmacy: { label: 'apteka', accusative: 'aptekę', radius: 4, dwell: [1 * MIN, 4 * MIN], weight: 1 },
  clinic: { label: 'przychodnia', accusative: 'przychodnię', radius: 6, dwell: [4 * MIN, 15 * MIN], weight: 1 },
  library: { label: 'biblioteka', accusative: 'bibliotekę', radius: 6, dwell: [4 * MIN, 15 * MIN], weight: 1 },
  community_centre: { label: 'dom kultury', accusative: 'dom kultury', radius: 8, dwell: [5 * MIN, 20 * MIN], weight: 1 },
  place_of_worship: { label: 'kaplica', accusative: 'kaplicę', radius: 8, dwell: [5 * MIN, 20 * MIN], weight: 1 },
};

// dwa punkty bliżej niż tyle metrów to jedno miejsce (np. kilka słupków jednego przystanku)
const MERGE_PLACES_M = 18;

export function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// MARK: - Graf chodników

interface Arc {
  to: number;
  len: number;
}

export class StreetGraph {
  readonly nodes: Point[];
  readonly adj: Arc[][];
  readonly edges: readonly (readonly [number, number, 0 | 1])[];

  constructor() {
    this.nodes = STREET_NODES.map(([x, y]) => ({ x, y }));
    this.adj = this.nodes.map(() => []);
    this.edges = STREET_EDGES;
    for (const [a, b] of STREET_EDGES) {
      const len = dist(this.nodes[a], this.nodes[b]);
      this.adj[a].push({ to: b, len });
      this.adj[b].push({ to: a, len });
    }
  }

  nearestNode(p: Point): number {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const d = dist(p, this.nodes[i]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  // Najkrótsza droga chodnikami (A*), jako lista punktów od from do to
  path(from: number, to: number): Point[] {
    if (from === to) return [this.nodes[from]];
    const n = this.nodes.length;
    const g = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const goal = this.nodes[to];
    const heap = new MinHeap();
    g[from] = 0;
    heap.push(from, dist(this.nodes[from], goal));
    while (heap.size > 0) {
      const v = heap.pop();
      if (v === to) break;
      if (closed[v]) continue;
      closed[v] = 1;
      for (const { to: u, len } of this.adj[v]) {
        const cost = g[v] + len;
        if (cost < g[u]) {
          g[u] = cost;
          prev[u] = v;
          heap.push(u, cost + dist(this.nodes[u], goal));
        }
      }
    }
    if (prev[to] < 0) return [this.nodes[from], this.nodes[to]];
    const out: Point[] = [];
    for (let v = to; v >= 0; v = prev[v]) out.push(this.nodes[v]);
    return out.reverse();
  }
}

class MinHeap {
  private ids: number[] = [];
  private keys: number[] = [];

  get size(): number {
    return this.ids.length;
  }

  push(id: number, key: number): void {
    this.ids.push(id);
    this.keys.push(key);
    let i = this.ids.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.keys[parent] <= this.keys[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number {
    const top = this.ids[0];
    const lastId = this.ids.pop()!;
    const lastKey = this.keys.pop()!;
    if (this.ids.length > 0) {
      this.ids[0] = lastId;
      this.keys[0] = lastKey;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.ids.length && this.keys[l] < this.keys[m]) m = l;
        if (r < this.ids.length && this.keys[r] < this.keys[m]) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.ids[a], this.ids[b]] = [this.ids[b], this.ids[a]];
    [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
  }
}

// MARK: - Miejsca

export function buildPlaces(graph: StreetGraph): Place[] {
  const places: Place[] = [];
  for (const osm of OSM_PLACES) {
    const kind = KINDS[osm.kind];
    if (!kind) continue;
    const center = { x: osm.x, y: osm.y };
    // kilka słupków jednego przystanku albo sklep w galerii to jedno miejsce
    const same = places.find((p) => dist(p.center, center) < MERGE_PLACES_M);
    if (same) {
      if (kind.weight > same.weight) Object.assign(same, describe(kind, osm.name, osm.kind), { kind: osm.kind });
      same.weight += kind.weight * 0.5;
      continue;
    }
    places.push({
      id: places.length,
      kind: osm.kind,
      ...describe(kind, osm.name, osm.kind),
      center,
      node: graph.nearestNode(center),
      radius: kind.radius,
      dwell: kind.dwell,
      weight: kind.weight,
    });
  }
  return places;
}

// przystanki podpisujemy ogólnie, bo kilka słupków ma tę samą nazwę co dworzec obok
const GENERIC_LABEL = new Set(['bus_stop', 'tram_stop', 'platform']);

function describe(kind: PlaceKind, name: string, osmKind: string): Pick<Place, 'label' | 'accusative' | 'radius' | 'dwell' | 'weight'> {
  // krótkie, znane nazwy na mapie; długich nazw szkół nie pokazujemy
  const label = name && name.length <= 22 && !GENERIC_LABEL.has(osmKind) ? name : kind.label;
  return { label, accusative: kind.accusative, radius: kind.radius, dwell: kind.dwell, weight: kind.weight };
}

export function pickPlace(places: Place[], rand: () => number, except?: Place): Place {
  let total = 0;
  for (const p of places) if (p !== except) total += p.weight;
  let r = rand() * total;
  for (const p of places) {
    if (p === except) continue;
    r -= p.weight;
    if (r <= 0) return p;
  }
  return places[places.length - 1];
}

// Punkt w miejscu, w którym ktoś stoi: blisko wejścia, nie w środku budynku
export function spotIn(place: Place, graph: StreetGraph, rand: () => number, radius = place.radius): Point {
  const door = graph.nodes[place.node];
  // środek skupiska między punktem z mapy a chodnikiem, z którego się wchodzi
  const cx = place.center.x * 0.4 + door.x * 0.6;
  const cy = place.center.y * 0.4 + door.y * 0.6;
  const angle = rand() * Math.PI * 2;
  const r = Math.sqrt(rand()) * radius;
  return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
}

// MARK: - Stan jednej osoby

export type Activity =
  | {
      mode: 'dwell';
      place: Place;
      // kiedy (w sekundach symulacji) rusza dalej; Infinity = zostaje
      leaveAt: number;
      // dokąd teraz drobi kroki i do kiedy stoi w miejscu
      spot: Point;
      pauseUntil: number;
    }
  | {
      mode: 'walk';
      to: Place;
      path: Point[];
      seg: number;
      // ile metrów przeszła na bieżącym odcinku
      along: number;
    };

export interface Walker {
  activity: Activity;
  // którą stroną chodnika idzie: przesunięcie w bok od osi ulicy w metrach
  side: number;
  speed: number;
  // osoby idące razem mają tego samego przewodnika i ruszają za nim
  leader: number | null;
  // ile sekund później rusza za przewodnikiem
  lag: number;
  // szukana osoba i rodzina nigdzie nie idą
  stays: boolean;
  // dokąd idzie grupa, gdy przewodnik już ruszył, a ta osoba jeszcze czeka chwilę
  pendingTo?: Place;
}

// Pozycja na ścieżce z przesunięciem w bok, żeby ludzie szli chodnikiem, a nie środkiem jezdni
export function walkPosition(w: Walker & { activity: Extract<Activity, { mode: 'walk' }> }): Point {
  const { path, seg, along } = w.activity;
  const a = path[seg];
  const b = path[Math.min(seg + 1, path.length - 1)];
  const len = dist(a, b);
  if (len < 1e-6) return { ...a };
  const t = along / len;
  const nx = -(b.y - a.y) / len;
  const ny = (b.x - a.x) / len;
  return { x: a.x + (b.x - a.x) * t + nx * w.side, y: a.y + (b.y - a.y) * t + ny * w.side };
}

// MARK: - Miasto: graf i miejsca liczone raz

export interface City {
  graph: StreetGraph;
  places: Place[];
}

let city: City | null = null;

export function getCity(): City {
  if (!city) {
    const graph = new StreetGraph();
    city = { graph, places: buildPlaces(graph) };
  }
  return city;
}

export function findPlace(places: Place[], match: (p: Place) => boolean, fallback: Point): Place {
  return places.find(match) ?? places.reduce((best, p) => (dist(p.center, fallback) < dist(best.center, fallback) ? p : best));
}

export function dwellTime(place: Place, rand: () => number): number {
  const [lo, hi] = place.dwell;
  return lo + rand() * (hi - lo);
}
