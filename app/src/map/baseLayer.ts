import L from 'leaflet';
import { PMTiles, type RangeResponse, type Source } from 'pmtiles';
import { leafletLayer } from 'protomaps-leaflet';

// Podkład mapy z lokalnego pliku zamiast kafelków z tile.openstreetmap.org,
// bo zasady OSM nie pozwalają używać ich serwerów offline.
// Plik to wycinek danych OSM (Protomaps, zoom 12-15) dla obszaru demo,
// skąd i jak go odtworzyć: docs/offline-map.md
const MAP_FILE = `${import.meta.env.BASE_URL}maps/praga.pmtiles`;

export const MAP_BOUNDS = L.latLngBounds([52.243, 21.015], [52.27, 21.06]);
export const MAP_MIN_ZOOM = 13;
export const MAP_MAX_ZOOM = 18;

// Pobiera cały plik jednym zwykłym GET-em (service worker trzyma go w cache)
// i wycina z niego fragmenty w pamięci. Domyślne źródło pmtiles używa
// zapytań Range, których cache service workera nie obsługuje.
class WholeFileSource implements Source {
  private file: Promise<Blob>;

  constructor(private url: string) {
    this.file = fetch(url).then((res) => {
      if (!res.ok) throw new Error(`Nie udało się wczytać mapy: ${res.status}`);
      return res.blob();
    });
  }

  getKey() {
    return this.url;
  }

  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    const file = await this.file;
    return { data: await file.slice(offset, offset + length).arrayBuffer() };
  }
}

export function createBaseLayer(dark: boolean) {
  return leafletLayer({
    url: new PMTiles(new WholeFileSource(MAP_FILE)),
    flavor: dark ? 'black' : 'grayscale',
    lang: 'pl',
    maxDataZoom: 15,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">Współtwórcy OpenStreetMap</a>, ' +
      '<a href="https://protomaps.com">Protomaps</a>',
  }) as unknown as L.Layer;
}
