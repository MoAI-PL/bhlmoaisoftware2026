import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { PersonView, SimEngine, SimEvent } from '../sim/engine.ts';
import { AREA_CENTER, DEFAULT_AREA, toLatLon } from '../sim/scenarios.ts';
import type { Area } from '../sim/scenarios.ts';

export const COLORS = {
  lost: '#ff4d4f',
  family: '#4da3ff',
  walker: '#7c8796',
  carrying: '#ffb020',
  mesh: '#d9bf94',
  tram: '#ffffff',
  link: 'rgba(255, 176, 32, 0.6)',
  grid: 'rgba(120, 150, 180, 0.18)',
  gridLabel: 'rgba(160, 185, 210, 0.55)',
};

const WAVE_MS = 1400;
const LINE_MS = 1600;
const MAX_EFFECTS = 400;

interface Effect {
  kind: 'wave' | 'line';
  bornAt: number;
  a: L.LatLng;
  b?: L.LatLng;
}

// Animacje trzymamy poza Reactem, żeby nie przerysowywać komponentów co klatkę
export class EffectQueue {
  items: Effect[] = [];

  add(events: SimEvent[], people: PersonView[], now: number): void {
    for (const e of events) {
      if (e.kind === 'detect') {
        const ll = toLatLon({ x: e.x, y: e.y });
        this.items.push({ kind: 'wave', bornAt: now, a: L.latLng(ll.lat, ll.lon) });
      } else {
        const from = people[e.from];
        const to = people[e.to];
        if (from && to) {
          this.items.push({ kind: 'line', bornAt: now, a: L.latLng(from.lat, from.lon), b: L.latLng(to.lat, to.lon) });
        }
      }
    }
    if (this.items.length > MAX_EFFECTS) this.items.splice(0, this.items.length - MAX_EFFECTS);
  }

  clear(): void {
    this.items = [];
  }
}

interface Props {
  engine: SimEngine | null;
  effects: EffectQueue;
}

export function SimMap({ engine, effects }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tilesOkRef = useRef(false);
  const engineRef = useRef(engine);
  engineRef.current = engine;

  useEffect(() => {
    const box = boxRef.current!;
    const map = L.map(box, { zoomControl: true, attributionControl: true, zoomSnap: 0.25 }).setView([AREA_CENTER.lat, AREA_CENTER.lon], 15);
    mapRef.current = map;

    // kafelki tylko online; gdy się nie wczytają, zostaje ciemne tło z siatką
    if (navigator.onLine) {
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      });
      tiles.on('tileload', () => {
        tilesOkRef.current = true;
      });
      tiles.addTo(map);
    }

    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      drawFrame(map, canvasRef.current!, engineRef.current, effects, tilesOkRef.current);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      map.remove();
      mapRef.current = null;
    };
  }, [effects]);

  // scenariusz z siatką pokazuje całe miasto, stare zostają w dzielnicy jak wcześniej
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !engine) return;
    if (!engine.mesh) {
      map.setView([AREA_CENTER.lat, AREA_CENTER.lon], 15, { animate: false });
      return;
    }
    const { nw, se } = areaCorners(engine.area);
    // u góry miejsce na kafelki z licznikami, żeby nie zasłaniały skupisk
    map.fitBounds([nw, se], { animate: false, paddingTopLeft: [4, 130], paddingBottomRight: [4, 40] });
  }, [engine]);

  return (
    <div className="map-wrap">
      <div ref={boxRef} className="map" />
      <canvas ref={canvasRef} className="map-overlay" />
    </div>
  );
}

function drawFrame(map: L.Map, canvas: HTMLCanvasElement, engine: SimEngine | null, effects: EffectQueue, tilesOk: boolean) {
  const size = map.getSize();
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== size.x * dpr || canvas.height !== size.y * dpr) {
    canvas.width = size.x * dpr;
    canvas.height = size.y * dpr;
    canvas.style.width = `${size.x}px`;
    canvas.style.height = `${size.y}px`;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size.x, size.y);

  if (!tilesOk) drawGrid(ctx, map, size);
  drawArea(ctx, map, engine?.area ?? DEFAULT_AREA);
  if (!engine) return;

  const now = performance.now();
  const people = engine.view();
  const pt = (lat: number, lon: number) => map.latLngToContainerPoint([lat, lon]);

  // linie między telefonami w zasięgu, jedna ścieżka na całą siatkę
  if (engine.mesh) {
    const links = engine.currentLinks();
    const screen = people.map((p) => pt(p.lat, p.lon));
    ctx.strokeStyle = COLORS.link;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k < links.length; k += 2) {
      const a = screen[links[k]];
      const b = screen[links[k + 1]];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    drawTram(ctx, people, pt);
  }

  // linie przekazań i fale wykryć
  effects.items = effects.items.filter((e) => now - e.bornAt < (e.kind === 'wave' ? WAVE_MS : LINE_MS));
  for (const e of effects.items) {
    const t = (now - e.bornAt) / (e.kind === 'wave' ? WAVE_MS : LINE_MS);
    const a = map.latLngToContainerPoint(e.a);
    if (e.kind === 'line' && e.b) {
      const b = map.latLngToContainerPoint(e.b);
      ctx.strokeStyle = `rgba(255, 176, 32, ${0.9 * (1 - t)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(255, 77, 79, ${0.8 * (1 - t)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 6 + t * 34, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // zasięg Bluetooth wokół zgubionej
  const lost = people.find((p) => p.role === 'lost');
  if (lost) {
    const c = pt(lost.lat, lost.lon);
    const edge = pt(lost.lat, lost.lon + metersToLon(engine.config.rangeM));
    ctx.fillStyle = 'rgba(255, 77, 79, 0.10)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.abs(edge.x - c.x), 0, Math.PI * 2);
    ctx.fill();
  }

  // przechodnie pod spodem, zgubiona i rodzina na wierzchu
  const order = { walker: 0, family: 1, lost: 2 } as const;
  for (const p of [...people].sort((a, b) => order[a.role] - order[b.role])) {
    const c = pt(p.lat, p.lon);
    const special = p.role !== 'walker';
    ctx.fillStyle =
      p.role === 'lost'
        ? COLORS.lost
        : p.role === 'family'
          ? COLORS.family
          : p.carrying
            ? COLORS.carrying
            : p.onTram
              ? COLORS.tram
              : p.inMesh
                ? COLORS.mesh
                : COLORS.walker;
    ctx.beginPath();
    ctx.arc(c.x, c.y, special ? 8 : p.carrying ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (special) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(p.role === 'lost' ? 'A' : 'C', c.x + 11, c.y + 4);
    }
  }
}

function metersToLon(m: number): number {
  return m / (111_320 * Math.cos((AREA_CENTER.lat * Math.PI) / 180));
}

function areaCorners(area: Area): { nw: L.LatLngTuple; se: L.LatLngTuple } {
  const half = area.sizeM / 2;
  const halfY = (area.heightM ?? area.sizeM) / 2;
  const nw = toLatLon({ x: area.center.x - half, y: area.center.y + halfY });
  const se = toLatLon({ x: area.center.x + half, y: area.center.y - halfY });
  return { nw: [nw.lat, nw.lon], se: [se.lat, se.lon] };
}

// Wagon tramwaju wokół jadących nim osób
function drawTram(ctx: CanvasRenderingContext2D, people: PersonView[], pt: (lat: number, lon: number) => L.Point) {
  let n = 0;
  let x = 0;
  let y = 0;
  for (const p of people) {
    if (!p.onTram) continue;
    const c = pt(p.lat, p.lon);
    x += c.x;
    y += c.y;
    n++;
  }
  if (n === 0) return;
  x /= n;
  y /= n;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - 20, y - 9, 40, 18, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('tramwaj', x - 22, y - 14);
}

function drawArea(ctx: CanvasRenderingContext2D, map: L.Map, area: Area) {
  const { nw, se } = areaCorners(area);
  const a = map.latLngToContainerPoint(nw);
  const b = map.latLngToContainerPoint(se);
  ctx.strokeStyle = 'rgba(160, 185, 210, 0.35)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1;
  ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  ctx.setLineDash([]);
}

// Siatka współrzędnych zamiast kafelków, gdy nie ma internetu
function drawGrid(ctx: CanvasRenderingContext2D, map: L.Map, size: L.Point) {
  const bounds = map.getBounds();
  const step = map.getZoom() >= 15 ? 0.005 : 0.02;
  ctx.strokeStyle = COLORS.grid;
  ctx.fillStyle = COLORS.gridLabel;
  ctx.lineWidth = 1;
  ctx.font = '11px ui-monospace, monospace';

  for (let lat = Math.ceil(bounds.getSouth() / step) * step; lat <= bounds.getNorth(); lat += step) {
    const y = map.latLngToContainerPoint([lat, bounds.getWest()]).y;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size.x, y);
    ctx.stroke();
    ctx.fillText(`${lat.toFixed(3)}°N`, 6, y - 4);
  }
  for (let lon = Math.ceil(bounds.getWest() / step) * step; lon <= bounds.getEast(); lon += step) {
    const x = map.latLngToContainerPoint([bounds.getSouth(), lon]).x;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size.y);
    ctx.stroke();
    ctx.fillText(`${lon.toFixed(3)}°E`, x + 4, size.y - 8);
  }
}
