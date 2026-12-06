// Silnik symulatora siatki. Czysty TypeScript bez DOM, żeby dało się go testować.
// Wykrycia i wymiany idą przez prawdziwe funkcje protokołu z shared/.
import {
  WINDOW_SECONDS,
  beaconIdHexFor,
  candidateBeaconIds,
  encodeMessage,
  makeBatches,
  makeDigest,
  makeSighting,
  mergeSightings,
  windowIndex,
} from '../../../shared/src/index.ts';
import type { Sighting } from '../../../shared/src/index.ts';
import { DEFAULT_AREA, randomPoint, scenarioById, toLatLon } from './scenarios.ts';
import type { Area, Point, Role } from './scenarios.ts';
import { dwellTime, getCity, pickPlace, spotIn, walkPosition } from './crowd.ts';
import type { City, Place, Walker } from './crowd.ts';

export const MIN_PEOPLE = 50;
export const MAX_PEOPLE = 200;
// scenariusz z siatką wszystkich telefonów liczy sąsiadów przez kratki, więc mieści więcej ludzi
export const MAX_PEOPLE_MESH = 1500;
// komunikat o połączeniu skupisk tylko, gdy dołącza co najmniej tyle osób
export const MERGE_MIN = 20;
const MAX_LINKS = 6000;
export const MIN_RANGE_M = 20;
export const MAX_RANGE_M = 50;
export const DETECT_EVERY_S = 60;
export const EXCHANGE_COOLDOWN_S = 30;
const TICK_S = 1;
const MAX_EVENTS = 500;

export interface SimConfig {
  people: number;
  rangeM: number;
  seed: number;
  scenarioId: string;
  startUnix: number;
}

export const DEFAULT_CONFIG: SimConfig = {
  people: 150,
  rangeM: 30,
  seed: 7,
  scenarioId: 'rozproszeni',
  startUnix: 1765012345,
};

export interface PersonView {
  id: number;
  role: Role;
  x: number;
  y: number;
  lat: number;
  lon: number;
  carrying: boolean;
  hops: number | null;
  // w największej siatce (tylko scenariusze z siatką wszystkich)
  inMesh: boolean;
  onTram: boolean;
  // stoi w jakimś miejscu (przystanek, sklep), a nie idzie
  dwelling: boolean;
}

// Miejsce na mapie z liczbą osób, które tam teraz stoją
export interface PlaceView {
  label: string;
  lat: number;
  lon: number;
  people: number;
}

// Połączenie dwóch skupisk w jedną siatkę
export interface MeshMerge {
  at: number;
  // kto połączył: tramwaj albo przechodzień
  via: 'tramwaj' | 'przechodzień';
  // skupisko w bierniku, np. „stadion”
  place: string;
  added: number;
  total: number;
}

export type SimEvent =
  | { kind: 'detect'; at: number; personId: number; x: number; y: number }
  | { kind: 'transfer'; at: number; from: number; to: number; count: number };

export interface SimStats {
  simSeconds: number;
  carriers: number;
  maxHops: number;
  detections: number;
  exchanges: number;
  arrivedAfterS: number | null;
  arrivedHops: number | null;
  lastPacket: string | null;
  // siatka wszystkich telefonów: największa połączona grupa i liczba grup
  meshLargest: number;
  meshGroups: number;
  lastMerge: MeshMerge | null;
}

interface Person {
  id: number;
  role: Role;
  pos: Point;
  target: Point;
  home: Point;
  tether?: number;
  speed: number;
  store: Map<string, Sighting>;
  lastDetectAt: number;
  cluster: string;
  // tramwaj: trasa, odcinek, kierunek, postój i stałe przesunięcie w wagonie
  route?: Point[];
  stops?: number[];
  seg: number;
  dir: 1 | -1;
  dwell: number;
  offset: Point;
  // chodzenie po ulicach w scenariuszu ze skupiskami
  walker?: Walker;
}

// tempo drobnych kroków w miejscu, gdy ktoś czeka na przystanku albo w sklepie
const MILL_SPEED = 0.35;

const TRAM_DWELL_S = 20;
const SETTLE_S = 10;

// mulberry32: małe, szybkie i powtarzalne przy tym samym ziarnie
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function scenarioMaxPeople(scenarioId: string): number {
  return scenarioById(scenarioId).mesh ? MAX_PEOPLE_MESH : MAX_PEOPLE;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// odwrotność wzoru z protokołu: odległość = 10 ^ ((-59 - rssi) / 25)
function rssiAt(meters: number, noise: number): number {
  return Math.round(-59 - 25 * Math.log10(Math.max(meters, 0.3)) + noise);
}

export class SimEngine {
  readonly config: SimConfig;
  private rand: () => number;
  private people: Person[] = [];
  private secret = new Uint8Array(32);
  private beaconWindow = -1;
  private beaconIdHex = '';
  private familyIds = new Set<string>();
  private pairCooldown = new Map<number, number>();
  // siatka wszystkich: union-find po parach, które kiedykolwiek były w zasięgu
  private parent = new Int32Array(0);
  private groupSize = new Int32Array(0);
  private links: number[] = [];
  readonly area: Area;
  readonly mesh: boolean;
  // ulice i miejsca, gdy scenariusz z nich korzysta
  readonly city: City | null;
  // przewodnik grupy → osoby, które idą razem z nim
  private followers = new Map<number, number[]>();
  private events: SimEvent[] = [];
  private stats: SimStats = {
    simSeconds: 0,
    carriers: 0,
    maxHops: 0,
    detections: 0,
    exchanges: 0,
    arrivedAfterS: null,
    arrivedHops: null,
    lastPacket: null,
    meshLargest: 0,
    meshGroups: 0,
    lastMerge: null,
  };

  private constructor(config: SimConfig) {
    this.config = {
      ...config,
      people: Math.round(clamp(config.people, MIN_PEOPLE, scenarioMaxPeople(config.scenarioId))),
      rangeM: clamp(config.rangeM, MIN_RANGE_M, MAX_RANGE_M),
    };
    this.rand = seededRandom(this.config.seed);
    const scenario = scenarioById(this.config.scenarioId);
    this.area = scenario.area ?? DEFAULT_AREA;
    this.mesh = scenario.mesh === true;
    this.city = scenario.streets ? getCity() : null;
  }

  static async create(config: Partial<SimConfig> = {}): Promise<SimEngine> {
    const engine = new SimEngine({ ...DEFAULT_CONFIG, ...config });
    await engine.init();
    return engine;
  }

  private async init(): Promise<void> {
    // sekret z ziarna, żeby ten sam seed dawał te same hashe
    for (let i = 0; i < this.secret.length; i++) this.secret[i] = Math.floor(this.rand() * 256);

    const placements = scenarioById(this.config.scenarioId).place(this.config.people, this.rand);
    this.people = placements.map((p, id) => ({
      id,
      role: p.role,
      pos: { ...p.start },
      target: { ...p.start },
      home: { ...p.start },
      tether: p.tether,
      speed: p.speed,
      store: new Map(),
      lastDetectAt: -Infinity,
      cluster: p.cluster ?? 'ulicę',
      route: p.route,
      stops: p.stops,
      seg: 0,
      dir: 1,
      dwell: p.route ? TRAM_DWELL_S : 0,
      offset: p.route ? { x: p.start.x - p.route[0].x, y: p.start.y - p.route[0].y } : { x: 0, y: 0 },
      walker: p.walker,
    }));
    for (const p of this.people) if (!p.route && !p.walker) p.target = this.nextTarget(p);
    for (const p of this.people) {
      const leader = p.walker?.leader;
      if (leader === null || leader === undefined) continue;
      const list = this.followers.get(leader);
      if (list) list.push(p.id);
      else this.followers.set(leader, [p.id]);
    }
    this.parent = new Int32Array(this.people.length).map((_, i) => i);
    this.groupSize = new Int32Array(this.people.length).fill(1);
    await this.syncWindow();
  }

  get unixNow(): number {
    return this.config.startUnix + Math.floor(this.stats.simSeconds);
  }

  get lostBeaconIdHex(): string {
    return this.beaconIdHex;
  }

  // Czy rodzina rozpozna ten hash jako zgubioną (z okien z ostatnich 48 h)
  isLostBeacon(beaconIdHex: string): boolean {
    return this.familyIds.has(beaconIdHex);
  }

  // Przesuwa symulację o dtSeconds czasu symulowanego i zwraca zdarzenia z tego kroku
  async step(dtSeconds: number): Promise<SimEvent[]> {
    this.events = [];
    let left = dtSeconds;
    while (left > 1e-9) {
      const h = Math.min(TICK_S, left);
      await this.tick(h);
      left -= h;
    }
    return this.events;
  }

  // Liczy aż ślad dotrze do rodziny albo minie limit, zwraca czas dotarcia
  async runUntilArrival(maxSeconds: number): Promise<number | null> {
    while (this.stats.arrivedAfterS === null && this.stats.simSeconds < maxSeconds) {
      await this.step(10);
    }
    return this.stats.arrivedAfterS;
  }

  view(): PersonView[] {
    const largest = this.mesh ? this.largestRoot() : -1;
    return this.people.map((p) => {
      const ll = toLatLon(p.pos);
      return {
        id: p.id,
        role: p.role,
        x: p.pos.x,
        y: p.pos.y,
        lat: ll.lat,
        lon: ll.lon,
        carrying: p.store.size > 0,
        hops: minHops(p.store),
        inMesh: largest >= 0 && this.find(p.id) === largest,
        onTram: p.route !== undefined,
        dwelling: p.walker?.activity.mode === 'dwell',
      };
    });
  }

  // Miejsca, w których ktoś teraz stoi, do podpisów na mapie
  placesView(): PlaceView[] {
    if (!this.city) return [];
    // środek skupiska to średnia pozycja ludzi, którzy tam stoją, a nie punkt z mapy
    const sums = new Map<Place, { x: number; y: number; n: number }>();
    for (const p of this.people) {
      const a = p.walker?.activity;
      if (a?.mode !== 'dwell') continue;
      const sum = sums.get(a.place) ?? { x: 0, y: 0, n: 0 };
      sum.x += p.pos.x;
      sum.y += p.pos.y;
      sum.n += 1;
      sums.set(a.place, sum);
    }
    return [...sums].map(([place, sum]) => {
      const ll = toLatLon({ x: sum.x / sum.n, y: sum.y / sum.n });
      return { label: place.label, lat: ll.lat, lon: ll.lon, people: sum.n };
    });
  }

  getStats(): SimStats {
    let carriers = 0;
    let maxHops = 0;
    for (const p of this.people) {
      if (p.role === 'walker' && p.store.size > 0) carriers++;
      for (const s of p.store.values()) maxHops = Math.max(maxHops, s.hops);
    }
    let meshLargest = 0;
    let meshGroups = 0;
    for (let i = 0; i < this.people.length; i++) {
      if (this.parent[i] !== i) continue;
      meshGroups++;
      meshLargest = Math.max(meshLargest, this.groupSize[i]);
    }
    return { ...this.stats, carriers, maxHops, meshLargest, meshGroups };
  }

  // Pary w zasięgu z ostatniego kroku jako płaska lista [a, b, a, b, …], do rysowania połączeń
  currentLinks(): readonly number[] {
    return this.links;
  }

  // Czy dwie osoby są w jednej siatce (połączone przez kogokolwiek po drodze)
  sameMeshGroup(a: number, b: number): boolean {
    return this.find(a) === this.find(b);
  }

  private find(i: number): number {
    while (this.parent[i] !== i) {
      this.parent[i] = this.parent[this.parent[i]];
      i = this.parent[i];
    }
    return i;
  }

  private largestRoot(): number {
    let best = -1;
    for (let i = 0; i < this.people.length; i++) {
      if (this.parent[i] === i && (best < 0 || this.groupSize[i] > this.groupSize[best])) best = i;
    }
    return best;
  }

  // Łączy grupy dwóch osób w zasięgu i zapisuje duże połączenia skupisk
  private union(a: Person, b: Person): void {
    const ra = this.find(a.id);
    const rb = this.find(b.id);
    if (ra === rb) return;
    const sa = this.groupSize[ra];
    const sb = this.groupSize[rb];
    const [big, small] = sa >= sb ? [ra, rb] : [rb, ra];
    this.parent[small] = big;
    this.groupSize[big] = sa + sb;
    // pierwsze sekundy to tworzenie się skupisk, nie łączenie
    if (!this.mesh || Math.min(sa, sb) < MERGE_MIN || this.stats.simSeconds < SETTLE_S) return;

    // dołącza grupa osoby spoza tramwaju, a gdy tramwaju nie ma, mniejsza grupa
    const tram = a.route ? a : b.route ? b : null;
    const joined = tram ? (tram === a ? b : a) : sa <= sb ? a : b;
    const added = joined === a ? sa : sb;
    // przechodzień w drodze nie ma skupiska, więc podajemy miejsce drugiej strony
    const other = joined === a ? b : a;
    const place = joined.cluster !== 'ulicę' ? joined.cluster : other.cluster;
    this.stats.lastMerge = {
      at: this.stats.simSeconds,
      via: tram ? 'tramwaj' : 'przechodzień',
      place,
      added,
      total: sa + sb,
    };
  }

  private async tick(h: number): Promise<void> {
    this.stats.simSeconds += h;
    for (const p of this.people) this.move(p, h);
    await this.syncWindow();
    await this.detect();
    this.exchange();
    this.checkArrival();
  }

  private move(p: Person, h: number): void {
    if (p.route) {
      this.moveOnRoute(p, h);
      return;
    }
    if (p.walker) {
      this.moveWalker(p, p.walker, h);
      return;
    }
    let step = p.speed * h;
    while (step > 0) {
      const d = dist(p.pos, p.target);
      if (d <= step) {
        p.pos = { ...p.target };
        step -= d;
        p.target = this.nextTarget(p);
        if (d === 0) break;
      } else {
        p.pos.x += ((p.target.x - p.pos.x) / d) * step;
        p.pos.y += ((p.target.y - p.pos.y) / d) * step;
        step = 0;
      }
    }
  }

  // Ruch po chodnikach: postój w miejscu z drobnymi krokami, potem droga do kolejnego miejsca
  private moveWalker(p: Person, w: Walker, h: number): void {
    const { graph, places } = this.city!;
    const now = this.stats.simSeconds;
    const a = w.activity;

    if (a.mode === 'dwell') {
      // przewodnik (albo ktoś, kto idzie sam) rusza, gdy minie czas postoju; grupa rusza za nim
      if (!w.stays && w.leader === null && now >= a.leaveAt) {
        const to = pickPlace(places, this.rand, a.place);
        this.startWalk(p, w, to);
        for (const id of this.followers.get(p.id) ?? []) {
          const f = this.people[id];
          const fw = f.walker!;
          if (fw.activity.mode === 'dwell') fw.activity.leaveAt = now + fw.lag;
          fw.pendingTo = to;
        }
        return;
      }
      if (w.leader !== null && w.pendingTo && now >= a.leaveAt) {
        const to = w.pendingTo;
        w.pendingTo = undefined;
        this.startWalk(p, w, to);
        return;
      }
      // drobne kroki w miejscu: kilka metrów, potem chwila stania
      if (now < a.pauseUntil) return;
      const d = dist(p.pos, a.spot);
      const step = MILL_SPEED * h;
      if (d <= step) {
        p.pos = this.inArea(a.spot);
        a.pauseUntil = now + 4 + this.rand() * 36;
        a.spot = this.inArea(spotIn(a.place, graph, this.rand, w.stays ? 4 : a.place.radius));
      } else {
        p.pos = { x: p.pos.x + ((a.spot.x - p.pos.x) / d) * step, y: p.pos.y + ((a.spot.y - p.pos.y) / d) * step };
      }
      return;
    }

    // droga: odcinek po odcinku, chodnikiem z boku ulicy
    let left = w.speed * h;
    while (left > 0) {
      const from = a.path[a.seg];
      const to = a.path[a.seg + 1];
      if (!to) {
        this.arrive(p, w, a.to);
        return;
      }
      const segLen = dist(from, to);
      if (a.along + left < segLen) {
        a.along += left;
        left = 0;
      } else {
        left -= segLen - a.along;
        a.seg += 1;
        a.along = 0;
      }
    }
    if (a.seg >= a.path.length - 1) {
      this.arrive(p, w, a.to);
      return;
    }
    p.pos = this.inArea(walkPosition(w as Walker & { activity: typeof a }));
  }

  private startWalk(p: Person, w: Walker, to: Place): void {
    const { graph } = this.city!;
    const path = graph.path(graph.nearestNode(p.pos), to.node);
    path.unshift({ ...p.pos });
    path.push(this.inArea(spotIn(to, graph, this.rand)));
    w.activity = { mode: 'walk', to, path, seg: 0, along: 0 };
    p.cluster = 'ulicę';
  }

  private arrive(p: Person, w: Walker, place: Place): void {
    const now = this.stats.simSeconds;
    const end = w.activity.mode === 'walk' ? w.activity.path[w.activity.path.length - 1] : p.pos;
    p.pos = this.inArea(end);
    // osoby z grupy czekają, aż przewodnik zdecyduje, że idą dalej; jeśli już ruszył, idą za nim
    const leaveAt = w.leader === null ? now + dwellTime(place, this.rand) : w.pendingTo ? now + w.lag : Infinity;
    w.activity = { mode: 'dwell', place, leaveAt, spot: { ...p.pos }, pauseUntil: now + 3 + this.rand() * 15 };
    p.cluster = place.accusative;
  }

  private inArea(pt: Point): Point {
    const c = this.area.center;
    const half = this.area.sizeM / 2;
    const halfY = (this.area.heightM ?? this.area.sizeM) / 2;
    return { x: clamp(pt.x, c.x - half, c.x + half), y: clamp(pt.y, c.y - halfY, c.y + halfY) };
  }

  // Tramwaj jedzie tam i z powrotem po trasie i stoi na przystankach
  private moveOnRoute(p: Person, h: number): void {
    const route = p.route!;
    let left = h;
    while (left > 1e-9) {
      if (p.dwell > 0) {
        const wait = Math.min(p.dwell, left);
        p.dwell -= wait;
        left -= wait;
        continue;
      }
      const next = p.seg + p.dir;
      const base = { x: p.pos.x - p.offset.x, y: p.pos.y - p.offset.y };
      const d = dist(base, route[next]);
      const step = p.speed * left;
      if (d <= step) {
        p.pos = { x: route[next].x + p.offset.x, y: route[next].y + p.offset.y };
        left -= d / p.speed;
        p.seg = next;
        if (next === 0 || next === route.length - 1) p.dir = p.dir === 1 ? -1 : 1;
        if (p.stops?.includes(next)) p.dwell = TRAM_DWELL_S;
      } else {
        p.pos.x += ((route[next].x - base.x) / d) * step;
        p.pos.y += ((route[next].y - base.y) / d) * step;
        left = 0;
      }
    }
  }

  private nextTarget(p: Person): Point {
    if (p.tether === undefined) return randomPoint(this.rand);
    const angle = this.rand() * Math.PI * 2;
    const r = Math.sqrt(this.rand()) * p.tether;
    const half = this.area.sizeM / 2;
    const halfY = (this.area.heightM ?? this.area.sizeM) / 2;
    const c = this.area.center;
    return {
      x: clamp(p.home.x + Math.cos(angle) * r, c.x - half, c.x + half),
      y: clamp(p.home.y + Math.sin(angle) * r, c.y - halfY, c.y + halfY),
    };
  }

  // Zgubiona nadaje beacon z rotującym hashem, rodzina zna sekret i liczy kandydatów
  private async syncWindow(): Promise<void> {
    const index = windowIndex(this.unixNow, WINDOW_SECONDS);
    if (index === this.beaconWindow) return;
    this.beaconWindow = index;
    this.beaconIdHex = await beaconIdHexFor(this.secret, index);
    this.familyIds = new Set(await candidateBeaconIds(this.secret, this.unixNow));
  }

  private async detect(): Promise<void> {
    const lost = this.people.find((p) => p.role === 'lost');
    if (!lost) return;
    const now = this.unixNow;

    for (const p of this.people) {
      if (p === lost) continue;
      const d = dist(p.pos, lost.pos);
      if (d > this.config.rangeM || this.stats.simSeconds - p.lastDetectAt < DETECT_EVERY_S) continue;

      p.lastDetectAt = this.stats.simSeconds;
      const ll = toLatLon(p.pos);
      const sighting = await makeSighting({
        beaconIdHex: this.beaconIdHex,
        seenAt: now,
        lat: Number(ll.lat.toFixed(6)),
        lon: Number(ll.lon.toFixed(6)),
        accuracyM: 5 + Math.round(this.rand() * 10),
        rssi: rssiAt(d, (this.rand() - 0.5) * 8),
      });
      mergeSightings(p.store, [sighting], now);
      this.stats.detections++;
      this.pushEvent({ kind: 'detect', at: this.stats.simSeconds, personId: p.id, x: p.pos.x, y: p.pos.y });
    }
  }

  // Pary w zasięgu, w tej samej kolejności co pętla „każdy z każdym” (i rośnie, potem j rośnie),
  // ale szukane przez kratki o boku równym zasięgowi, żeby tysiąc osób nie zwalniało strony
  private pairsInRange(): number[] {
    const range = this.config.rangeM;
    const n = this.people.length;
    const cells = new Map<number, number[]>();
    const cellOf = (p: Point) => [Math.floor(p.x / range), Math.floor(p.y / range)];
    const key = (cx: number, cy: number) => (cx + 50_000) * 100_000 + (cy + 50_000);
    for (let i = 0; i < n; i++) {
      const [cx, cy] = cellOf(this.people[i].pos);
      const k = key(cx, cy);
      const list = cells.get(k);
      if (list) list.push(i);
      else cells.set(k, [i]);
    }
    const pairs: number[] = [];
    const near: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = this.people[i];
      const [cx, cy] = cellOf(a.pos);
      near.length = 0;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const list = cells.get(key(cx + dx, cy + dy));
          if (!list) continue;
          for (const j of list) if (j > i && dist(a.pos, this.people[j].pos) <= range) near.push(j);
        }
      }
      near.sort((x, y) => x - y);
      for (const j of near) pairs.push(i, j);
    }
    return pairs;
  }

  // Każda para w zasięgu wymienia digest i batch, nie częściej niż co 30 s
  private exchange(): void {
    const now = this.unixNow;
    const pairs = this.pairsInRange();
    const pending: [Person, Person, ReturnType<typeof makeBatches>][] | null = this.mesh ? [] : null;
    this.links = pairs.length > MAX_LINKS * 2 ? pairs.slice(0, MAX_LINKS * 2) : pairs;

    for (let k = 0; k < pairs.length; k += 2) {
      const i = pairs[k];
      const j = pairs[k + 1];
      const a = this.people[i];
      const b = this.people[j];
      this.union(a, b);
      if (a.store.size === 0 && b.store.size === 0) continue;

      const key = i * 100_000 + j;
      const last = this.pairCooldown.get(key);
      if (last !== undefined && this.stats.simSeconds - last < EXCHANGE_COOLDOWN_S) continue;
      this.pairCooldown.set(key, this.stats.simSeconds);

      const toB = makeBatches(a.store.values(), makeDigest(b.store.values(), now).ids, now);
      const toA = makeBatches(b.store.values(), makeDigest(a.store.values(), now).ids, now);
      this.stats.exchanges++;
      if (pending) {
        pending.push([a, b, toB], [b, a, toA]);
      } else {
        this.deliver(a, b, toB, now);
        this.deliver(b, a, toA, now);
      }
    }
    // w siatce wszystkich ślad robi jeden skok na krok, więc liczba skoków to najkrótsza droga
    if (pending) for (const [from, to, batches] of pending) this.deliver(from, to, batches, now);
  }

  private deliver(from: Person, to: Person, batches: ReturnType<typeof makeBatches>, now: number): void {
    let count = 0;
    for (const batch of batches) {
      const result = mergeSightings(to.store, batch.sightings, now);
      count += result.added.length + result.improved.length;
      this.stats.lastPacket = encodeMessage(batch);
    }
    if (count > 0) this.pushEvent({ kind: 'transfer', at: this.stats.simSeconds, from: from.id, to: to.id, count });
  }

  // Rodzina dopasowuje hashe ze swojej bazy do tych, które sama policzyła z sekretu
  private checkArrival(): void {
    if (this.stats.arrivedAfterS !== null) return;
    const family = this.people.find((p) => p.role === 'family');
    if (!family) return;
    let best: number | null = null;
    for (const s of family.store.values()) {
      if (this.familyIds.has(s.beaconIdHex)) best = best === null ? s.hops : Math.min(best, s.hops);
    }
    if (best === null) return;
    this.stats.arrivedAfterS = this.stats.simSeconds;
    this.stats.arrivedHops = best;
  }

  private pushEvent(event: SimEvent): void {
    if (this.events.length < MAX_EVENTS) this.events.push(event);
  }
}

function minHops(store: Map<string, Sighting>): number | null {
  let best: number | null = null;
  for (const s of store.values()) best = best === null ? s.hops : Math.min(best, s.hops);
  return best;
}
