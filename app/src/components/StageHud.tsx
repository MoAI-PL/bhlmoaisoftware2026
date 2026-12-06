import type { SimStats } from "../sim/engine.ts";
import { arrivalMinutes, clock, hops } from "./format.ts";

interface Props {
  stats: SimStats | null;
  people: number;
  mesh: boolean;
}

// baner o połączeniu skupisk wisi tyle sekund symulacji
const MERGE_SHOW_S = 60;

// Duże liczby na mapie, czytelne z końca sali
export function StageHud({ stats, people, mesh }: Props) {
  if (!stats) return null;
  const arrived = stats.arrivedAfterS !== null;
  const walkers = Math.max(0, people - 2);
  const merge =
    mesh &&
    stats.lastMerge &&
    stats.simSeconds - stats.lastMerge.at < MERGE_SHOW_S
      ? stats.lastMerge
      : null;

  return (
    <div className="hud" aria-live="polite">
      <div className="hud-top">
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
          {mesh ? (
            <>
              <div className="hud-tile mesh">
                <span>połączeni w jednej siatce</span>
                <strong>
                  {stats.meshLargest}
                  <small> / {people}</small>
                </strong>
              </div>
              <div className="hud-tile">
                <span>osobne grupy</span>
                <strong>{stats.meshGroups}</strong>
              </div>
            </>
          ) : (
            <div className="hud-tile">
              <span>skoki</span>
              <strong>{stats.maxHops}</strong>
            </div>
          )}
        </div>

        {merge && (
          <div className="hud-merge" key={merge.at}>
            {merge.via === "tramwaj" ? "Tramwaj" : "Przechodzień"} połączył{" "}
            {merge.place}: +{merge.added} osób w siatce
          </div>
        )}
      </div>

      <div className={`hud-banner ${arrived ? "found" : ""}`}>
        {arrived ? (
          <>
            <strong>
              Ślad dotarł do rodziny po {arrivalMinutes(stats.arrivedAfterS!)}{" "}
              min
            </strong>
            <span>
              szukana osoba, {hops(stats.arrivedHops ?? 0)}, bez internetu
            </span>
          </>
        ) : (
          <>
            <strong>Rodzina czeka na ślad</strong>
            <span>
              Brak sygnału w siatce (nie znaleziono nie znaczy zaginęła)
            </span>
          </>
        )}
      </div>
    </div>
  );
}
