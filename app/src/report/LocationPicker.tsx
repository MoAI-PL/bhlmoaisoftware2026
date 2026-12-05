import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { GeoPoint } from '@moai/shared';
import { createBaseLayer, MAP_BOUNDS, MAP_MAX_ZOOM, MAP_MIN_ZOOM } from '../map/baseLayer';
import { DEMO_CENTER } from '../map/ResourceMap';

interface Props {
  value: GeoPoint | null;
  onChange: (point: GeoPoint) => void;
}

// Mała mapa do wskazania miejsca jednym dotknięciem. Podkład z lokalnego pliku, więc działa offline.
export function LocationPicker({ value, onChange }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.CircleMarker | null>(null);
  // handler kliknięcia powstaje raz, więc aktualne onChange czyta z refa
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!mapEl.current || map.current) return;
    const m = L.map(mapEl.current, {
      minZoom: MAP_MIN_ZOOM,
      maxZoom: MAP_MAX_ZOOM,
      maxBounds: MAP_BOUNDS.pad(0.1),
    }).setView(DEMO_CENTER, 16);
    createBaseLayer(document.documentElement.dataset.theme === 'dark').addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  // pinezka idzie za wybranym miejscem (z kliknięcia albo z GPS)
  useEffect(() => {
    const m = map.current;
    if (!m || !value) return;
    const latLng: L.LatLngExpression = [value.lat, value.lng];
    if (marker.current) marker.current.setLatLng(latLng);
    else marker.current = L.circleMarker(latLng, { radius: 12, weight: 4, className: 'report-pin' }).addTo(m);
    m.panTo(latLng);
  }, [value]);

  return <div ref={mapEl} className="report-map" aria-label="Dotknij mapy, żeby wskazać miejsce" />;
}
