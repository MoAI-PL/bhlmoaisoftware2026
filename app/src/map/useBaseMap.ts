import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { createBaseLayer, MAP_BOUNDS, MAP_MAX_ZOOM, MAP_MIN_ZOOM } from './baseLayer';

// obszar demo: Praga-Północ
export const DEMO_CENTER: L.LatLngExpression = [52.2555, 21.0345];
export const DEMO_ZOOM = 15;

/** Mapa z offline'owym podkładem i jedną warstwą na pinezki. */
export function useBaseMap(onMapClick?: () => void) {
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const onClick = useRef(onMapClick);

  useEffect(() => {
    onClick.current = onMapClick;
  });

  useEffect(() => {
    if (!mapEl.current || map.current) return;
    const m = L.map(mapEl.current, {
      zoomControl: true,
      minZoom: MAP_MIN_ZOOM,
      maxZoom: MAP_MAX_ZOOM,
      maxBounds: MAP_BOUNDS.pad(0.1),
    }).setView(DEMO_CENTER, DEMO_ZOOM);
    createBaseLayer(document.documentElement.dataset.theme === 'dark').addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on('click', () => onClick.current?.());
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      layer.current = null;
    };
  }, []);

  return { mapEl, map, layer };
}
