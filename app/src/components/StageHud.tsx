import type { SimStats } from '../sim/engine.ts';
import { arrivalMinutes, clock, hops } from './format.ts';

interface Props {
  stats: SimStats | null;
  people: number;
}

// Duże liczby na mapie, czytelne z końca sali
export function StageHud({ stats, people }: Props) {
  if (!stats) return null;
  const arrived = stats.arrivedAfterS !== null;
  const walkers = Math.max(0, people - 2);

  return (
    <div className="hud" aria-live="polite">
      <div className="hud-tiles">
        <div className="hud-tile">
          <span>czas</span>
          <strong>{clock(stats.simSeconds)}</strong>
        </div>
        <div className="hud-tile carriers">
          <span>niesie ślad</span>
          <strong>
            {stats.carriers}
            <small> / {walkers}</small>
          </strong>
        </div>
        <div className="hud-tile">
          <span>skoki</span>
          <strong>{stats.maxHops}</strong>
        </div>
      </div>

      <div className={`hud-banner ${arrived ? 'found' : ''}`}>
        {arrived ? (
          <>
            <strong>Ślad dotarł do rodziny po {arrivalMinutes(stats.arrivedAfterS!)} min</strong>
            <span>Ania, {hops(stats.arrivedHops ?? 0)}, bez internetu</span>
          </>
        ) : (
          <>
            <strong>Rodzina czeka na ślad</strong>
            <span>Brak sygnału w siatce (nie znaleziono nie znaczy zaginęła)</span>
          </>
        )}
      </div>
    </div>
  );
}
