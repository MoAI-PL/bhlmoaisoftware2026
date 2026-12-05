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
import { AREA_SIZE_M, randomPoint, scenarioById, toLatLon } from './scenarios.ts';
import type { Point, Role } from './scenarios.ts';

export const MIN_PEOPLE = 50;
export const MAX_PEOPLE = 200;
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
}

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
  };

  private constructor(config: SimConfig) {
    this.config = {
      ...config,
      people: Math.round(clamp(config.people, MIN_PEOPLE, MAX_PEOPLE)),
      rangeM: clamp(config.rangeM, MIN_RANGE_M, MAX_RANGE_M),
    };
    this.rand = seededRandom(this.config.seed);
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
    }));
    for (const p of this.people) p.target = this.nextTarget(p);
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
      };
    });
  }

  getStats(): SimStats {
    let carriers = 0;
    let maxHops = 0;
    for (const p of this.people) {
      if (p.role === 'walker' && p.store.size > 0) carriers++;
      for (const s of p.store.values()) maxHops = Math.max(maxHops, s.hops);
    }
    return { ...this.stats, carriers, maxHops };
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

  private nextTarget(p: Person): Point {
    if (p.tether === undefined) return randomPoint(this.rand);
    const angle = this.rand() * Math.PI * 2;
    const r = Math.sqrt(this.rand()) * p.tether;
    const half = AREA_SIZE_M / 2;
    return {
      x: clamp(p.home.x + Math.cos(angle) * r, -half, half),
      y: clamp(p.home.y + Math.sin(angle) * r, -half, half),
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

  // Każda para w zasięgu wymienia digest i batch, nie częściej niż co 30 s.
  // Przy 200 osobach sprawdzanie wszystkich par jest wystarczająco szybkie.
  private exchange(): void {
    const now = this.unixNow;
    const range = this.config.rangeM;
    const n = this.people.length;

    for (let i = 0; i < n; i++) {
      const a = this.people[i];
      for (let j = i + 1; j < n; j++) {
        const b = this.people[j];
        if (a.store.size === 0 && b.store.size === 0) continue;
        if (dist(a.pos, b.pos) > range) continue;

        const key = i * MAX_PEOPLE + j;
        const last = this.pairCooldown.get(key);
        if (last !== undefined && this.stats.simSeconds - last < EXCHANGE_COOLDOWN_S) continue;
        this.pairCooldown.set(key, this.stats.simSeconds);

        const toB = makeBatches(a.store.values(), makeDigest(b.store.values(), now).ids, now);
        const toA = makeBatches(b.store.values(), makeDigest(a.store.values(), now).ids, now);
        this.stats.exchanges++;
        this.deliver(a, b, toB, now);
        this.deliver(b, a, toA, now);
      }
    }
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
