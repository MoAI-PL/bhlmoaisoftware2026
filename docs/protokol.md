# Protokół Odnalezionych

Ten sam protokół realizują apka iOS (`ios/`, Swift) i kod w TypeScripcie (`shared/`, `app/`, `server/`). Wzorcem jest `shared/`, a jego wyniki są zapisane w `shared/test/vectors.json`. Swift musi dawać dokładnie te same wartości.

## Jak sprawdzić

```
npm test -w shared        # testy protokołu (Node 22.18+, bez instalowania paczek)
npm run vectors -w shared # przelicza vectors.json po zmianie protokołu
```

Test `vectors.json jest aktualny` pilnuje, żeby plik z wektorami zgadzał się z kodem. Po każdej zmianie wektorów trzeba skopiować plik do `ios/Odnalezieni/Resources/vectors.json`.

## 1. Sekret i rotujący identyfikator

| Co | Jak |
|---|---|
| sekret | 32 losowe bajty, w QR jako Base64URL bez `=` (43 znaki) |
| okno | 900 s, w trybie demo 30 s |
| numer okna | `floor(unixSeconds / okno)`, kodowany jako uint64 big-endian (8 bajtów) |
| `beaconId` | pierwsze 14 bajtów `HMAC-SHA256(klucz: sekret, wiadomość: uint64_be(numerOkna))` |
| `beaconIdHex` | 28 znaków hex, małe litery |
| UUID beaconu | `0DA1` + 14 bajtów `beaconId`, zapis UUID wielkimi literami |

Przykład z wektorów: sekret `00 01 02 … 1f`, czas `1765000799`, okno 900 s, numer okna `1961111`, UUID `0DA17621-ED8D-6C1D-2AA6-9034C73AF0E7`. Sekundę później (`1765000800`) zaczyna się nowe okno i UUID jest zupełnie inny.

Dekodowanie Base64URL w Swift: `-` → `+`, `_` → `/`, dopełnić `=` do wielokrotności 4.

## 2. Dopasowanie u rodziny

Rodzina zna sekret, więc liczy `beaconId` dla wszystkich okien od `now − 48 h` do `now + 1 okno` i szuka ich w swojej bazie:

- zawsze dla okna 900 s (194 hashe);
- w trybie demo dodatkowo dla okna 30 s (5762 hashe).

Zbiór trzymamy w pamięci i przeliczamy co okno. Z pasujących wpisów pokazujemy najświeższy, a przy równym czasie ten z mniejszą liczbą skoków (`latestSighting` w `shared/src/match.ts`).

Tekst statusu (forma neutralna): `Widziano 12 min temu, ok. 15 m (1 skok)`. Gdy nic nie pasuje: `Brak sygnału w siatce (nie znaleziono nie znaczy zaginęła)`. Nigdy nie piszemy „zaginęła”.

Ustalenia:

- `hops = 0` (rodzina sama złapała sygnał) pokazujemy jako „bezpośrednio”;
- odmiana: 1 skok, 2–4 skoki, 5+ skoków (12–14 skoków);
- czas: „przed chwilą” poniżej minuty, potem „N min temu”, od godziny „N h M min temu”.

## 3. Wpis „widziałem” (`Sighting`)

| Pole | Typ | Znaczenie |
|---|---|---|
| `id` | string | pierwsze 16 znaków hex z `SHA-256(beaconIdHex + status + "_" + floor(seenAt / 60))`, bez statusu `status` to pusty napis |
| `beaconIdHex` | string | 28 znaków hex |
| `seenAt` | number | sekundy Unix |
| `lat`, `lon` | number | pozycja telefonu, który odebrał sygnał |
| `accuracyM` | number | dokładność GPS w metrach, `-1`, gdy pozycji jeszcze nie ma |
| `rssi` | number | siła sygnału w dBm |
| `hops` | number | 0 = własne wykrycie, każde przekazanie +1, maks. 10 |
| `expiresAt` | number | `seenAt + 48 h` |
| `status` | string, opcjonalne | tylko we wpisie wysłanym przez samą osobę: `ok`, `help` albo `medical` |

Ten sam beacon w tej samej minucie daje to samo `id`, niezależnie od tego, kto go zobaczył. Przy powtórce zostaje wersja z mniejszym `hops`.

Odrzucamy wpis, gdy:

- wygasł (`expiresAt <= now` albo `seenAt + 48 h <= now`);
- `seenAt` jest w przyszłości o ponad 5 min;
- `hops` nie jest liczbą całkowitą od 0 do 10;
- `id` albo `beaconIdHex` ma zły format (małe litery hex, 16 i 28 znaków);
- `|lat| > 90` albo `|lon| > 180`;
- brakuje któregoś pola liczbowego;
- `status` jest podany, ale spoza listy `ok`, `help`, `medical`.

Do bazy zapisujemy tylko pola z tabeli, nadmiarowe pola są wycinane.

### Status od samej osoby („Daj znać bliskim”)

Szukana osoba jednym dotknięciem tworzy wpis ze swoim bieżącym `beaconIdHex`, swoją pozycją GPS, `hops = 0`, `rssi = -40` i polem `status`. Wpis idzie siatką jak każdy inny, więc po drodze nikt nie wie, czyj to status. Rodzina dopasowuje go po hashach jak zwykły ślad i pokazuje np. `Prosi o pomoc, 3 min temu (2 skoki)`.

| `status` | Tekst u bliskich |
|---|---|
| `ok` | Daje znać: wszystko w porządku |
| `help` | Prosi o pomoc |
| `medical` | Potrzebna pomoc medyczna |

Status jest częścią `id`, więc nie nadpisuje „widziałem” z tej samej minuty. Starsze wersje apki pole `status` pomijają i traktują wpis jak zwykły ślad.

Baza w telefonie: plik JSON w Documents, zapis atomowy, czyszczenie wygasłych przy starcie i co 5 min, limit 5000 wpisów (najstarsze po `seenAt` wypadają).

### Odległość

`odległość = 10 ^ ((-59 - rssi) / 25)` metrów, pokazywana zawsze jako przybliżenie:

| Odległość | Etykieta |
|---|---|
| < 2 m | `< 2 m` |
| do 10 m | `ok. 5 m` |
| do 30 m | `ok. 15 m` |
| powyżej | `> 30 m` |

## 4. Wymiana (`SyncMessage`)

Ten sam JSON na każdym szczeblu drabiny łączności:

```json
{"type":"digest","ids":["1af299df6e62e834"]}
{"type":"batch","sightings":[{"id":"…","beaconIdHex":"…","seenAt":1765012345,"lat":52.2555,"lon":21.0345,"accuracyM":10,"rssi":-60,"hops":1,"expiresAt":1765185145}]}
{"type":"done"}
```

1. Po połączeniu obie strony wysyłają `digest`: `id` niewygasłych wpisów, maks. 200 najnowszych.
2. Po cudzym `digest` każda strona odsyła `batch` z wpisami, których druga strona nie ma: z `hops + 1`, po maks. 50 w wiadomości, razem maks. 200 najnowszych, bez wpisów z `hops >= 10` i bez wygasłych. Gdy cudzy `digest` jest pełny (200 id), nie wysyłamy wpisów starszych niż najstarszy znany nam wpis z tego `digest`, bo druga strona pewnie już je ma.
3. Na koniec każda strona wysyła `done`.
4. Odbiorca waliduje, deduplikuje i zapisuje wpisy, loguje to w Diagnostyce, a w trybie demo pokazuje toast i wibruje.
5. Nowe wpisy (własne wykrycie albo paczka od kogoś) wywołują nowy `digest` do pozostałych połączonych telefonów. Zmiany z 1 s idą jednym `digest`.
6. Na cudzy `digest` odpowiadamy swoim `digest` tylko wtedy, gdy są w nim `id`, których nie mamy, i nie prosiliśmy już o dokładnie te same. Zgodne bazy milkną, więc dwa telefony nie odbijają sobie `digest` w nieskończoność. Licznik wymian rośnie tylko, gdy przeszedł choć jeden wpis.

Wiadomość z nieznanym `type`, `digest` z ponad 200 id albo `batch` z ponad 50 wpisami odrzucamy w całości. W Swift trzeba napisać własne `Codable` z polem `type`, bo domyślne kodowanie enuma z wartościami daje inny JSON.

## 5. Ramki BLE (szczebel 2)

Wiadomości mają kilka KB, a BLE przenosi małe pakiety, więc dzielimy je na ramki:

```
[msgId u8][flags u8][index u16 BE][count u16 BE][dane…]
```

- `flags = 0x01` oznacza ostatnią ramkę;
- dane w ramce to `rozmiar ramki − 6` bajtów;
- pusta wiadomość to jedna ramka z samym nagłówkiem;
- odbiorca składa ramki po `msgId` i `index` (kolejność nie ma znaczenia) i porzuca niepełną wiadomość po 10 s.

Wzorzec: `shared/src/framing.ts`, przykład ramek w `vectors.json` (`frames`).

Połączenie GATT (`ios/Odnalezieni/Mesh/GattSyncManager.swift`):

- serwis `6F646E31-0000-4000-8000-000000000001`, charakterystyka `…0002` do zapisu (centrala → serwer), `…0003` z powiadomieniami (serwer → centrala); serwisu nie reklamujemy, telefony znajdują się po beaconie `0DA1…`;
- łączy się telefon o mniejszym `beaconIdHex`, żeby dwa telefony nie łączyły się naraz;
- przerwa przed kolejnym połączeniem z tym samym telefonem liczy się od końca poprzedniego:
  - gdy w wymianie przeszedł choć jeden wpis: 120 s, w trybie demo 10 s;
  - gdy wymiana była pusta: 5 min, w trybie demo 30 s;
  - po błędzie albo końcu czasu: 120 s, w trybie demo 10 s, a przy kolejnych błędach z rzędu przerwa rośnie dwukrotnie, najwyżej do 10 min, w trybie demo do 60 s;
- połączenie zamykamy po wymianie albo po 15 s.

## 6. Kody QR

```json
{"v":1,"type":"person","name":"Ania","secret":"<Base64URL>"}
{"v":1,"type":"rescue","label":"Ania (szukana)","expiresAt":1765065600,"tokens":["…"]}
{"v":1,"type":"batch","sightings":[…]}
```

Token ratownika to `beaconIdHex` z ostatnich okien kończących się na wybranej chwili:

- zwykle 24 okna po 900 s, czyli 6 h;
- w trybie demo 61 okien po 30 s, czyli 30 min, bo 6 h po 30 s nie zmieści się w QR.

Ratownik nie dostaje sekretu, więc nie policzy hashy spoza tego zakresu. Po `expiresAt` apka przestaje używać tokenów.

Paczka `batch` w QR ma maks. 10 wpisów. Kod `person` z sekretem innym niż 32 bajty odrzucamy.

## 6a. Skrzynka śladów online (szczebel 3)

Serwer w `server/` (Node 22, wbudowane `node:http` i `node:sqlite`, bez zależności). Nie zna ludzi, przechowuje tylko wpisy z punktu 3.

| Żądanie | Treść | Odpowiedź |
|---|---|---|
| `GET /` | – | `{"ok":true,"service":"odnalezieni-skrzynka","sightings":N}` |
| `POST /sightings` | `{"sightings":[…]}`, maks. 1000 | `{"saved":N,"duplicates":N,"rejected":N}` |
| `POST /lookup` | `{"beaconIds":[…]}`, maks. 6000 | `{"sightings":[…]}`, najnowsze pierwsze, maks. 1000 |

- Wpisy są walidowane tak samo jak w telefonie (`sightingProblem`), nadmiarowe pola są wycinane, a przy duplikacie zostaje mniejsze `hops`.
- Wpisy po 48 h znikają (sprzątanie przy starcie i co 10 min, a `/lookup` nigdy nie zwraca wygasłych).
- Ciało żądania maks. 1 MB, zły JSON daje 400, przekroczone limity 413.

Ustalenia:

- Wysłanie do skrzynki liczy się jak przekazanie: telefon wysyła maks. 1000 najnowszych wpisów z `hops + 1` i pomija te z `hops >= 10`, tak samo jak w `batch`. Serwer zapisuje je bez zmian.
- Rodzina pyta o okna 900 s z 48 h, a w trybie demo dodatkowo o okna 30 s tylko z ostatnich 2 h (pełne 48 h po 30 s to 5762 hashe na osobę, więcej niż limit). Do tego niewygasłe tokeny ratownika.
- Apka synchronizuje się sama, gdy `NWPathMonitor` zgłosi internet, potem co 2 min, oraz przyciskiem „Sprawdź online”. Adres serwera jest stałą w `ios/Odnalezieni/Core/OnlineBox.swift`.

## 7. Modele lokalne

- `MeProfile { displayName, secretBase64, demoMode }`: tylko w telefonie, nigdy go nie opuszcza.
- `FollowedPerson { id, name, secretBase64?, rescueTokens?, expiresAt? }`: osoba dodana z QR (`secretBase64`) albo z tokenu ratownika (`rescueTokens` i `expiresAt`).
