import type { SimStats } from '../sim/engine.ts';
import { COLORS } from './SimMap.tsx';
import { arrivalMinutes, clock, hops } from './format.ts';

interface Props {
  stats: SimStats;
  people: number;
  mesh: boolean;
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

export function StatsPanel({ stats, people, mesh }: Props) {
  const arrived = stats.arrivedAfterS !== null;
  const preview = packetPreview(stats.lastPacket);

  return (
    <section className="panel">
      <h2>Na żywo</h2>

      <div className={`arrival ${arrived ? 'found' : ''}`}>
        {arrived ? (
          <>
            <span className="arrival-label">Ślad dotarł do rodziny po</span>
            <strong>{arrivalMinutes(stats.arrivedAfterS!)} min</strong>
            <span className="arrival-sub">szukana osoba, {hops(stats.arrivedHops ?? 0)}</span>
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
        {mesh && (
          <>
            <dt>W jednej siatce</dt>
            <dd>
              {stats.meshLargest} z {people}
            </dd>
            <dt>Osobne grupy</dt>
            <dd>{stats.meshGroups}</dd>
          </>
        )}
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
        {mesh && (
          <>
            <li>
              <i style={{ background: COLORS.mesh }} /> w największej siatce
            </li>
            <li>
              <i style={{ background: COLORS.tram }} /> tramwaj
            </li>
          </>
        )}
      </ul>

      <h3>Ostatni pakiet w siatce</h3>
      {preview ? <pre className="packet">{preview}</pre> : <p className="hint">Jeszcze nikt nie przekazał śladu.</p>}
      <p className="hint">Przechodnie widzą tylko zmienny hash. Imię zna wyłącznie rodzina.</p>
    </section>
  );
}
