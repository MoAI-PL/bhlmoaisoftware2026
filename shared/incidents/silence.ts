// Mapa ciszy: dzielimy teren na kwadraty ok. 150 m i dla każdego pamiętamy ostatni
// sygnał (zgłoszenie, meldunek, głos z GPS, sprawdzenie punktu). Kwadrat, z którego
// odzywali się ludzie, a od dawna nic, to miejsce, gdzie mógł paść zasięg.
// Sprawdzenie punktu na mapie odświeża kwadrat, ale sam punkt go nie oznacza:
// dawno niesprawdzony punkt widać już jako przygaszoną pinezkę.
import type { GeoPoint, Millis } from '../types';

export const SILENCE_CELL_M = 150;
export const SILENCE_AFTER_MS = 2 * 60 * 60 * 1000;

const M_PER_DEG_LAT = 111_320;

export interface Signal {
  location: GeoPoint;
  at: Millis;
  /** ile osób stoi za sygnałem (zgłoszenie, meldunek); 0 dla punktów na mapie */
  people: number;
}

export interface SilentCell {
  key: string;
  /** [[południe, zachód], [północ, wschód]], format jak w Leaflet */
  bounds: [[number, number], [number, number]];
  lastSignal: Millis;
  signals: number;
  /** ile osób odzywało się stąd wcześniej */
  people: number;
}

interface CellAcc {
  row: number;
  col: number;
  lastSignal: Millis;
  signals: number;
  people: number;
}

// Szerokość kwadratu w stopniach długości zależy od szerokości geograficznej,
// więc liczymy ją dla środka rzędu. Dzięki temu siatka jest ta sama na każdym urządzeniu.
function lngStep(row: number, latStep: number, cellM: number): number {
  const rowLat = (row + 0.5) * latStep;
  return cellM / (M_PER_DEG_LAT * Math.cos((rowLat * Math.PI) / 180));
}

export function silentCells(
  signals: Signal[],
  now: Millis,
  cellM = SILENCE_CELL_M,
  afterMs = SILENCE_AFTER_MS,
): SilentCell[] {
  const latStep = cellM / M_PER_DEG_LAT;
  const cells = new Map<string, CellAcc>();

  for (const s of signals) {
    const row = Math.floor(s.location.lat / latStep);
    const col = Math.floor(s.location.lng / lngStep(row, latStep, cellM));
    const key = `${row}:${col}`;
    const cell = cells.get(key) ?? { row, col, lastSignal: 0, signals: 0, people: 0 };
    cell.lastSignal = Math.max(cell.lastSignal, s.at);
    cell.signals += 1;
    cell.people += s.people;
    cells.set(key, cell);
  }

  const silent: SilentCell[] = [];
  for (const [key, c] of cells) {
    if (c.people === 0 || now - c.lastSignal < afterMs) continue;
    const step = lngStep(c.row, latStep, cellM);
    silent.push({
      key,
      bounds: [
        [c.row * latStep, c.col * step],
        [(c.row + 1) * latStep, (c.col + 1) * step],
      ],
      lastSignal: c.lastSignal,
      signals: c.signals,
      people: c.people,
    });
  }
  // najdłużej milczące najpierw
  return silent.sort((a, b) => a.lastSignal - b.lastSignal);
}
