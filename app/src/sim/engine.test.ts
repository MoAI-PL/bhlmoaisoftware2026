import { describe, expect, it } from 'vitest';
import { decodeMessage, isValidSighting } from '../../../shared/src/index.ts';
import { MAX_PEOPLE, MIN_PEOPLE, SimEngine, seededRandom } from './engine.ts';
import { MAX_PEOPLE_MESH } from './engine.ts';
import type { SimEvent } from './engine.ts';
import { AREA_SIZE_M, CLUSTERS_AREA_M, CLUSTERS_HEIGHT_M } from './scenarios.ts';

const HOUR = 3600;

describe('silnik symulatora', () => {
  it('ziarno daje powtarzalne liczby', () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const seqA = [a(), a(), a()];
    expect(seqA).toEqual([b(), b(), b()]);
    expect(seqA.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it('pilnuje zakresu liczby osób i zasięgu', async () => {
    expect((await SimEngine.create({ people: 10, rangeM: 5 })).config).toMatchObject({ people: MIN_PEOPLE, rangeM: 20 });
    const big = await SimEngine.create({ people: 999, rangeM: 99 });
    expect(big.config).toMatchObject({ people: MAX_PEOPLE, rangeM: 50 });
    const view = big.view();
    expect(view).toHaveLength(MAX_PEOPLE);
    expect(view.filter((p) => p.role === 'lost')).toHaveLength(1);
    expect(view.filter((p) => p.role === 'family')).toHaveLength(1);
  });

  it('piesi chodzą z prędkością 1,4 m/s i zostają w obszarze', async () => {
    const engine = await SimEngine.create({ seed: 3 });
    const before = engine.view();
    await engine.step(10);
    const after = engine.view();
    const half = AREA_SIZE_M / 2;
    for (const p of after) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(half + 1e-6);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(half + 1e-6);
      if (p.role === 'walker') {
        const moved = Math.hypot(p.x - before[p.id].x, p.y - before[p.id].y);
        expect(moved).toBeLessThanOrEqual(14 + 1e-6);
      }
    }
  });

  it('ślad dociera do rodziny przez przechodniów', async () => {
    const engine = await SimEngine.create({ seed: 7, people: 150, rangeM: 30, scenarioId: 'ewakuacja-dworca' });
    const arrived = await engine.runUntilArrival(2 * HOUR);
    const stats = engine.getStats();

    expect(arrived).not.toBeNull();
    expect(stats.arrivedHops).toBeGreaterThanOrEqual(1);
    expect(stats.detections).toBeGreaterThan(0);
    expect(stats.carriers).toBeGreaterThan(1);
    expect(stats.maxHops).toBeLessThanOrEqual(10);

    // podgląd pakietu to prawdziwa wiadomość batch z hashem zgubionej (hash zmienia się co okno)
    const packet = decodeMessage(stats.lastPacket!);
    expect(packet?.type).toBe('batch');
    if (packet?.type === 'batch') {
      expect(packet.sightings.every((s) => isValidSighting(s, engine.unixNow))).toBe(true);
      expect(packet.sightings.every((s) => engine.isLostBeacon(s.beaconIdHex))).toBe(true);
    }
  });

  it('ten sam seed daje ten sam przebieg', async () => {
    const run = async () => {
      const engine = await SimEngine.create({ seed: 11, people: 80, rangeM: 40 });
      await engine.runUntilArrival(HOUR);
      return engine.getStats();
    };
    expect(await run()).toEqual(await run());
  });

  it('zdarzenia z kroku: wykrycia i przekazania', async () => {
    const engine = await SimEngine.create({ seed: 5, scenarioId: 'ewakuacja-dworca', rangeM: 50 });
    const events: SimEvent[] = [];
    for (let i = 0; i < 30; i++) events.push(...(await engine.step(20)));
    expect(events.some((e) => e.kind === 'detect')).toBe(true);
    expect(events.some((e) => e.kind === 'transfer')).toBe(true);
  });
});

describe('skupiska ludzi w mieście', () => {
  const town = (seed = 7, people = 220) => SimEngine.create({ seed, people, rangeM: 30, scenarioId: 'skupiska' });
  const ids = (engine: SimEngine) => {
    const view = engine.view();
    return { lost: view.find((p) => p.role === 'lost')!.id, family: view.find((p) => p.role === 'family')!.id };
  };

  it('na początku szukana osoba i rodzina są w osobnych skupiskach', async () => {
    const engine = await town();
    const { lost, family } = ids(engine);
    await engine.step(15);
    expect(engine.sameMeshGroup(lost, family)).toBe(false);
    expect(engine.getStats().meshGroups).toBeGreaterThan(5);
  });

  it('przechodnie łączą skupiska i ślad dociera do rodziny w najwyżej 10 skokach', async () => {
    const engine = await town();
    const arrived = await engine.runUntilArrival(1800);
    expect(arrived).not.toBeNull();
    expect(engine.getStats().arrivedHops).toBeLessThanOrEqual(10);
    expect(engine.getStats().lastMerge).toMatchObject({ via: 'przechodzień' });
  });

  it('wszyscy zostają w obszarze 760 × 420 m', async () => {
    const engine = await town(3);
    await engine.step(600);
    const half = CLUSTERS_AREA_M / 2;
    const halfY = CLUSTERS_HEIGHT_M / 2;
    for (const p of engine.view()) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(half + 1e-6);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(halfY + 1e-6);
    }
  });

  it('kto idzie, idzie chodnikiem, a nie na przełaj', async () => {
    const engine = await town(9);
    await engine.step(180);
    const { graph } = engine.city!;
    const toSegment = (p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
    };
    const walking = engine.view().filter((p) => p.role === 'walker' && !p.dwelling);
    expect(walking.length).toBeGreaterThan(20);
    // chodnik jest z boku osi ulicy, więc dopuszczamy kilka metrów; pierwsze i ostatnie metry to wejście do miejsca
    const offStreet = walking.filter((p) => Math.min(...graph.edges.map(([a, b]) => toSegment(p, graph.nodes[a], graph.nodes[b]))) > 8);
    expect(offStreet.length).toBeLessThan(walking.length * 0.15);
  });

  it('część ludzi stoi w miejscach, a skupiska mają nazwy', async () => {
    const engine = await town(4);
    await engine.step(60);
    const view = engine.view();
    const dwelling = view.filter((p) => p.dwelling).length;
    expect(dwelling).toBeGreaterThan(view.length * 0.5);
    expect(dwelling).toBeLessThan(view.length * 0.95);
    const places = engine.placesView();
    expect(places.some((p) => p.label === 'Galeria Wileńska' || p.label === 'Dworzec Wileński')).toBe(true);
  });

  it('ten sam seed daje tę samą siatkę', async () => {
    const run = async () => {
      const engine = await town(13, 400);
      await engine.step(260);
      return { stats: engine.getStats(), view: engine.view() };
    };
    expect(await run()).toEqual(await run());
  });

  it('krok z 1500 osobami mieści się w budżecie czasu', async () => {
    const engine = await town(5, 9999);
    expect(engine.config.people).toBe(MAX_PEOPLE_MESH);
    let worst = 0;
    for (let i = 0; i < 30; i++) {
      const t0 = performance.now();
      await engine.step(1);
      worst = Math.max(worst, performance.now() - t0);
    }
    expect(worst).toBeLessThan(100);
  });
});
