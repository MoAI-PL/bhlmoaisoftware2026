import { MAX_RANGE_M, MIN_PEOPLE, MIN_RANGE_M } from '../sim/engine.ts';
import { SCENARIOS } from '../sim/scenarios.ts';

interface Props {
  people: number;
  rangeM: number;
  speed: number;
  running: boolean;
  maxPeople: number;
  scenarioId: string;
  onPeople: (value: number) => void;
  onRange: (value: number) => void;
  onSpeed: (value: number) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onScenario: (id: string) => void;
}

export function ControlPanel(props: Props) {
  return (
    <section className="panel">
      <h2>Sterowanie</h2>

      <Slider label="Liczba ludzi" value={props.people} min={MIN_PEOPLE} max={props.maxPeople} step={props.maxPeople > 500 ? 50 : 10} unit="" onChange={props.onPeople} />
      <Slider label="Zasięg Bluetooth" value={props.rangeM} min={MIN_RANGE_M} max={MAX_RANGE_M} step={5} unit=" m" onChange={props.onRange} />
      <Slider label="Przyspieszenie" value={props.speed} min={1} max={20} step={1} unit="×" onChange={props.onSpeed} />
      <p className="hint">Zmiana liczby ludzi albo zasięgu zaczyna symulację od nowa.</p>

      <div className="buttons">
        {props.running ? (
          <button type="button" onClick={props.onPause}>
            Pauza
          </button>
        ) : (
          <button type="button" className="primary" onClick={props.onStart}>
            Start
          </button>
        )}
        <button type="button" onClick={props.onReset}>
          Reset
        </button>
      </div>
      {SCENARIOS.map((s) => (
        <button
          key={s.id}
          type="button"
          className={`scenario ${s.id === props.scenarioId ? 'active' : ''}`}
          aria-pressed={s.id === props.scenarioId}
          onClick={() => props.onScenario(s.id)}
        >
          Scenariusz: {s.label.charAt(0).toLowerCase() + s.label.slice(1)}
        </button>
      ))}
    </section>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}

function Slider({ label, value, min, max, step, unit, onChange }: SliderProps) {
  return (
    <label className="slider">
      <span>
        {label}
        <strong>
          {value}
          {unit}
        </strong>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
