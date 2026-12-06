import { describe, expect, it } from 'vitest';
import { decodeMessage, isValidSighting } from '../../../shared/src/index.ts';
import { MAX_PEOPLE, MIN_PEOPLE, SimEngine, seededRandom } from './engine.ts';
import { MAX_PEOPLE_MESH } from './engine.ts';
import type { SimEvent } from './engine.ts';
import { AREA_SIZE_M } from './scenarios.ts';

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

describe('miasto w czasie alarmu: skupiska i tramwaj', () => {
  const city = (seed = 7, people = 600) => SimEngine.create({ seed, people, rangeM: 30, scenarioId: 'miasto-alarm' });
  const ids = (engine: SimEngine) => {
    const view = engine.view();
    return { lost: view.find((p) => p.role === 'lost')!.id, family: view.find((p) => p.role === 'family')!.id };
  };

  it('stadion i przystanek przy Muzeum są osobno, dopóki tramwaj nie przyjedzie', async () => {
    const engine = await city();
    const { lost, family } = ids(engine);
    await engine.step(150);
    expect(engine.sameMeshGroup(lost, family)).toBe(false);
    expect(engine.getStats().meshGroups).toBeGreaterThan(1);

    await engine.step(150);
    expect(engine.sameMeshGroup(lost, family)).toBe(true);
    const merge = engine.getStats().lastMerge;
    expect(merge).toMatchObject({ via: 'tramwaj', place: 'stadion' });
    expect(merge!.added).toBeGreaterThan(200);
    expect(merge!.at).toBeGreaterThan(150);
  });

  it('ślad z drugiego brzegu Wisły dociera do rodziny na stadionie', async () => {
    const engine = await city();
    const arrived = await engine.runUntilArrival(600);
    expect(arrived).not.toBeNull();
    expect(arrived!).toBeGreaterThan(200);
    expect(engine.getStats().arrivedHops).toBeLessThanOrEqual(10);
  });

  it('ten sam seed daje tę samą siatkę', async () => {
    const run = async () => {
      const engine = await city(13, 400);
      await engine.step(260);
      return { stats: engine.getStats(), view: engine.view() };
    };
    expect(await run()).toEqual(await run());
  });

  it('krok z 1500 osobami mieści się w budżecie czasu', async () => {
    const engine = await city(5, 9999);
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
