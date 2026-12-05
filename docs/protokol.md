# Protokół Odnalezieni

Jedna specyfikacja dla apki iOS (`ios/`, Swift) i dla symulatora (`app/`, TypeScript). Implementacja wzorcowa jest w `shared/src/`, wektory testowe w `shared/test/vectors.json`. Swift ma dawać dokładnie te same wyniki.

## Rotujący identyfikator (haszowanie)

Telefon nie nadaje niczego, co da się powiązać z osobą. Nadaje hash, który zmienia się co okno czasowe.

| Pole | Wartość |
|---|---|
| sekret | 32 losowe bajty, w QR jako Base64URL bez `=` |
| okno | 900 s, w trybie demo 30 s |
| `windowIndex` | `floor(unixSeconds / okno)`, zapisany jako uint64 big-endian (8 bajtów) |
| `beaconId` | pierwsze 14 bajtów `HMAC-SHA256(klucz: sekret, wiadomość: windowIndex)`, w tekście 28 znaków hex małymi literami |
| UUID beaconu | `0DA1` + 14 bajtów `beaconId`, np. `0DA17621-ED8D-6C1D-2AA6-9034C73AF0E7` |

Rodzina z sekretem liczy hashe z ostatnich 48 h i jednego okna do przodu (w trybie demo także dla okna 30 s) i szuka ich w swojej bazie. Ratownik dostaje tylko listę hashy z wybranego okresu (token), nigdy sekret.

## Wpis „widziałem” (`Sighting`)

| Pole | Typ | Znaczenie |
|---|---|---|
| `id` | string | 16 znaków hex z `SHA-256(beaconIdHex + "_" + floor(seenAt / 60))` |
| `beaconIdHex` | string | 28 znaków hex |
| `seenAt` | number | sekundy Unix |
| `lat`, `lon` | number | pozycja telefonu, który odebrał sygnał |
| `accuracyM` | number | dokładność GPS w metrach, `-1` gdy brak pozycji |
| `rssi` | number | siła sygnału w dBm |
| `hops` | number | 0 = własne wykrycie, każde przekazanie dalej +1, maks. 10 |
| `expiresAt` | number | `seenAt + 48 h` |

Ten sam beacon w tej samej minucie to jeden wpis, niezależnie od tego, kto go zobaczył. Przy powtórce zostaje wersja z mniejszym `hops`. Wpis odrzucamy, gdy wygasł, ma czas z przyszłości (ponad 5 min), `hops > 10`, zły hex albo współrzędne spoza zakresu.

## Wiadomości między telefonami

Ten sam JSON w Multipeer, BLE GATT, skrzynce online i kodzie QR. Pole `type` rozróżnia rodzaj (w Swift potrzebny własny `Codable` z `type`, bo domyślny enum koduje się inaczej).

```json
{"type":"digest","ids":["1af299df6e62e834", "..."]}
{"type":"batch","sightings":[{"id":"...","beaconIdHex":"...","seenAt":1765012345,"lat":52.2555,"lon":21.0345,"accuracyM":10,"rssi":-60,"hops":1,"expiresAt":1765185145}]}
{"type":"done"}
```

Przebieg: obie strony wysyłają `digest` (maks. 200 najnowszych `id`), potem każda odsyła `batch` z wpisami, których brakuje drugiej (`hops + 1`, po maks. 50 w wiadomości, bez wpisów z `hops >= 10`), a na koniec `done`.

## Drabina łączności

1. **Multipeer** (`MultipeerConnectivity`, service type `odnalezieni-msh`): Bluetooth i Wi-Fi peer-to-peer, bez routera i internetu.
2. **Czysty BLE GATT**, gdy Wi-Fi jest wyłączone: serwis `6F646E31-0000-4000-8000-000000000001`, `rx` (write) `…0002`, `tx` (notify) `…0003`. Łączy się telefon o mniejszym `beaconIdHex`. Wiadomości dzielone na ramki: nagłówek 6 bajtów `[msgId u8][flags u8, 0x01 = ostatnia][index u16 BE][count u16 BE]`, niepełna wiadomość przepada po 10 s (`shared/src/framing.ts`).
3. **Skrzynka online**, gdy ktoś złapie internet: `POST /sightings` wysyła wpisy, `POST /lookup` z listą hashy zwraca pasujące. Serwer widzi tylko hashe.
4. **Kod QR** z paczką do 10 wpisów, gdy nic innego nie działa.

## Kody QR

```json
{"v":1,"type":"person","name":"Ania","secret":"<Base64URL>"}
{"v":1,"type":"rescue","label":"Ania (szukana)","expiresAt":1765065600,"tokens":["..."]}
{"v":1,"type":"batch","sightings":[...]}
```

Token ratownika w trybie normalnym obejmuje 6 h (24 hashe). W trybie demo tylko ostatnie 30 min (61 hashy), bo 6 h po 30 s nie zmieści się w kodzie QR.

## Odległość z RSSI

`odległość = 10 ^ ((-59 - rssi) / 25)` metrów, pokazywana jako `< 2 m`, `ok. 5 m`, `ok. 15 m` albo `> 30 m`. To przybliżenie, RSSI skacze o kilka dBm.
