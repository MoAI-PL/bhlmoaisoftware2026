import type { SimStats } from '../sim/engine.ts';
import { COLORS } from './SimMap.tsx';

interface Props {
  stats: SimStats;
  people: number;
}

function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

function hops(n: number): string {
  if (n === 0) return 'bezpośrednio';
  if (n === 1) return '1 skok';
  const last = n % 10;
  return last >= 2 && last <= 4 && (n % 100 < 12 || n % 100 > 14) ? `${n} skoki` : `${n} skoków`;
}

// Pokazujemy tylko pierwszy wpis z paczki, żeby podgląd był czytelny
function packetPreview(packet: string | null): string | null {
  if (!packet) return null;
  const data = JSON.parse(packet) as { type: string; sightings: unknown[] };
  const rest = data.sightings.length - 1;
  const shown = { type: data.type, sightings: data.sightings.slice(0, 1) };
  const text = JSON.stringify(shown, null, 2);
  if (rest <= 0) return text;
  const word = rest === 1 ? 'wpis' : rest % 10 >= 2 && rest % 10 <= 4 && (rest % 100 < 12 || rest % 100 > 14) ? 'wpisy' : 'wpisów';
  return `${text}\n… i jeszcze ${rest} ${word}`;
}

export function StatsPanel({ stats, people }: Props) {
  const arrived = stats.arrivedAfterS !== null;
  const preview = packetPreview(stats.lastPacket);

  return (
    <section className="panel">
      <h2>Na żywo</h2>

      <div className={`arrival ${arrived ? 'found' : ''}`}>
        {arrived ? (
          <>
            <span className="arrival-label">Ślad dotarł do rodziny po</span>
            <strong>{Math.max(1, Math.round(stats.arrivedAfterS! / 60))} min</strong>
            <span className="arrival-sub">Ania, {hops(stats.arrivedHops ?? 0)}</span>
          </>
        ) : (
          <>
            <span className="arrival-label">Rodzina</span>
            <span className="arrival-sub">Brak sygnału w siatce (nie znaleziono nie znaczy zaginęła)</span>
          </>
        )}
      </div>

      <dl className="stats">
        <dt>Czas symulacji</dt>
        <dd>{clock(stats.simSeconds)}</dd>
        <dt>Niesie ślad</dt>
        <dd>
          {stats.carriers} z {people - 2}
        </dd>
        <dt>Najwięcej skoków</dt>
        <dd>{stats.maxHops}</dd>
        <dt>Wykrycia / wymiany</dt>
        <dd>
          {stats.detections} / {stats.exchanges}
        </dd>
      </dl>

      <ul className="legend">
        <li>
          <i style={{ background: COLORS.lost }} /> A: zgubiona
        </li>
        <li>
          <i style={{ background: COLORS.family }} /> C: rodzina
        </li>
        <li>
          <i style={{ background: COLORS.walker }} /> przechodzień
        </li>
        <li>
          <i style={{ background: COLORS.carrying }} /> niesie ślad A
        </li>
      </ul>

      <h3>Ostatni pakiet w siatce</h3>
      {preview ? <pre className="packet">{preview}</pre> : <p className="hint">Jeszcze nikt nie przekazał śladu.</p>}
      <p className="hint">Przechodnie widzą tylko zmienny hash. Imię zna wyłącznie rodzina.</p>
    </section>
  );
}
