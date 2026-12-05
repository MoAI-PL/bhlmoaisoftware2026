# Mapa offline

Publiczne kafelki `tile.openstreetmap.org` nie mogą być używane offline ani pobierane z wyprzedzeniem ([zasady OSMF](https://operations.osmfoundation.org/policies/tiles/)). Dlatego podkład mapy trzymamy w aplikacji jako jeden plik.

- Plik: `app/public/maps/praga.pmtiles` (ok. 2,2 MB), format [PMTiles](https://docs.protomaps.com/pmtiles/), kafelki wektorowe.
- Obszar: Praga-Północ i okolice, zoom 12–15. Przy większym przybliżeniu wektory są skalowane, bez utraty ostrości.
- Rysowanie: `protomaps-leaflet` w motywie `grayscale` (szary podkład, żeby kolorowe pinezki były wyraźne), w motywie ciemnym `black`.
- Plik jest w cache service workera razem z aplikacją, więc mapa działa bez sieci od pierwszego uruchomienia i nie zużywa transferu przy kolejnych.

## Jak odtworzyć plik

Potrzebne narzędzie [`pmtiles`](https://github.com/protomaps/go-pmtiles/releases):

```bash
pmtiles extract https://build.protomaps.com/20261203.pmtiles praga.pmtiles \
  --bbox=21.015,52.243,21.060,52.270 --minzoom=12 --maxzoom=15
```

Inny obszar to inne `--bbox` (lon/lat SW, potem NE) i zmiana `MAP_BOUNDS` w `app/src/map/baseLayer.ts`.

## Licencje

- Dane mapy: © współtwórcy OpenStreetMap, licencja [ODbL](https://www.openstreetmap.org/copyright). Atrybucja jest widoczna w rogu mapy.
- Schemat kafelków i style: [Protomaps Basemap](https://github.com/protomaps/basemaps) (BSD-3-Clause, dane ODbL).
- Biblioteki: `protomaps-leaflet` (BSD-3-Clause), `pmtiles` (BSD-3-Clause), `leaflet` (BSD-2-Clause).
