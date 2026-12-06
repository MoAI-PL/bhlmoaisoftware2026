import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel.tsx';
import { EffectQueue, SimMap } from './components/SimMap.tsx';
import { StageHud } from './components/StageHud.tsx';
import { StatsPanel } from './components/StatsPanel.tsx';
import { DEFAULT_CONFIG, SimEngine, scenarioMaxPeople } from './sim/engine.ts';
import { scenarioById } from './sim/scenarios.ts';
import type { SimStats } from './sim/engine.ts';
import './styles.css';

const STATS_EVERY_MS = 200;
// jedna klatka nie przesuwa symulacji o więcej niż tyle sekund rzeczywistych
const MAX_FRAME_S = 0.1;
const START_SCENARIO = 'skupiska';

interface Settings {
  people: number;
  rangeM: number;
  scenarioId: string;
}

export function App() {
  // na start skupiska ludzi w mieście; pozostałe scenariusze są pod przyciskami
  const [settings, setSettings] = useState<Settings>(() => {
    const city = scenarioById(START_SCENARIO);
    return { people: city.people ?? DEFAULT_CONFIG.people, rangeM: DEFAULT_CONFIG.rangeM, scenarioId: city.id };
  });
  const [speed, setSpeed] = useState(scenarioById(START_SCENARIO).speed ?? 10);
  const [running, setRunning] = useState(false);
  const [engine, setEngine] = useState<SimEngine | null>(null);
  const [stats, setStats] = useState<SimStats | null>(null);
  const [effects] = useState(() => new EffectQueue());

  const speedRef = useRef(speed);
  speedRef.current = speed;
  // pierwsza symulacja rusza sama, żeby na pokazie nic nie klikać
  const autoStartRef = useRef(true);

  // nowy silnik przy każdej zmianie ustawień
  useEffect(() => {
    let cancelled = false;
    setRunning(false);
    effects.clear();
    SimEngine.create(settings).then((created) => {
      if (cancelled) return;
      setEngine(created);
      setStats(created.getStats());
      if (autoStartRef.current) {
        autoStartRef.current = false;
        setRunning(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [settings, effects]);

  // pętla symulacji: krok silnika co klatkę, statystyki kilka razy na sekundę
  useEffect(() => {
    if (!engine || !running) return;
    let frame = 0;
    let last = performance.now();
    let lastStats = 0;
    let busy = false;
    let stopped = false;

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(MAX_FRAME_S, (now - last) / 1000);
      last = now;
      if (busy) return;
      busy = true;
      engine.step(dt * speedRef.current).then((events) => {
        busy = false;
        if (stopped) return;
        if (events.length > 0) effects.add(events, engine.view(), performance.now());
        if (now - lastStats > STATS_EVERY_MS) {
          lastStats = now;
          setStats(engine.getStats());
        }
      });
    };
    frame = requestAnimationFrame(loop);

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      setStats(engine.getStats());
    };
  }, [engine, running, effects]);

  const reset = useCallback(() => setSettings((s) => ({ ...s })), []);
  // scenariusz z własną liczbą ludzi i przyspieszeniem; stare wracają do 150 osób
  const chooseScenario = useCallback((id: string) => {
    const scenario = scenarioById(id);
    autoStartRef.current = true;
    setSpeed(scenario.speed ?? 10);
    setSettings((s) => ({ ...s, scenarioId: scenario.id, people: scenario.people ?? DEFAULT_CONFIG.people }));
  }, []);
  const mesh = scenarioById(settings.scenarioId).mesh === true;

  return (
    <div className="layout">
      <header className="top">
        <h1>Odnalezieni</h1>
        <p>Symulator siatki: jak ślad zgubionej osoby wędruje od telefonu do telefonu, aż trafi do rodziny. Bez internetu i bez masztów.</p>
      </header>

      <main className="stage">
        <SimMap engine={engine} effects={effects} />
        <StageHud stats={stats} people={settings.people} mesh={mesh} />
      </main>

      <aside className="side">
        <ControlPanel
          people={settings.people}
          rangeM={settings.rangeM}
          speed={speed}
          running={running}
          maxPeople={scenarioMaxPeople(settings.scenarioId)}
          scenarioId={settings.scenarioId}
          onPeople={(people) => setSettings((s) => ({ ...s, people }))}
          onRange={(rangeM) => setSettings((s) => ({ ...s, rangeM }))}
          onSpeed={setSpeed}
          onStart={() => setRunning(true)}
          onPause={() => setRunning(false)}
          onReset={reset}
          onScenario={chooseScenario}
        />
        {stats && <StatsPanel stats={stats} people={settings.people} mesh={mesh} />}
      </aside>
    </div>
  );
}
