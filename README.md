# Odnalezieni

**Siatka telefonów, która odnajduje ludzi bez internetu.**

Projekt drużyny Moai Software (Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny) na 12. BEST Hacking League, kategoria Software, zadanie „Cyfrowa Tarcza”.

**Symulator siatki (działa w przeglądarce):** https://moai-pl.github.io/bhlmoaisoftware2026/

## Problem

W blackoucie, powodzi albo przy ewakuacji sieć komórkowa i internet padają albo są przeciążone. Rodziny się rozdzielają, gubią się dzieci i osoby starsze, a bliscy godzinami nie wiedzą, gdzie kto jest. Apple Find My i Google Find My Device szukają rzeczy, a nie ludzi, i wysyłają raporty przez internet na serwery jednej firmy.

## Rozwiązanie

Każdy telefon z aplikacją nadaje po Bluetooth zahaszowany identyfikator, który zmienia się co 15 minut. Telefony w pobliżu zapisują wpis „widziałem” z pozycją GPS i podają go dalej, aż ślad dotrze do rodziny.

1. **Przed kryzysem** telefon tworzy losowy sekret, a osoba daje go bliskim kodem QR.
2. **Nadawanie:** identyfikator to HMAC z sekretu i numeru 15-minutowego okna. Obcy widzą losowe bajty, nie wiedzą, kogo minęli, i nie połączą dwóch sygnałów tej samej osoby.
3. **Wykrywanie:** telefon obok zapisuje w swojej bazie hash, czas, swoją pozycję GPS i siłę sygnału, z której liczy przybliżoną odległość. Nie ma centralnej bazy.
4. **Przekazywanie dalej** tym, co akurat działa (drabina łączności):

   | Szczebel | Kiedy | Jak |
   |---|---|---|
   | 1. Telefon ↔ telefon | brak sieci, telefony obok siebie | MultipeerConnectivity: Bluetooth i Wi-Fi bezpośrednio, działa w trybie samolotowym |
   | 2. Sam Bluetooth | Wi-Fi wyłączone | ta sama wymiana przez BLE GATT |
   | 3. Skrzynka online | ktoś po drodze złapie internet | wysyła ślady na serwer, rodzina pyta o swoje hashe; serwer zna tylko hashe |
   | 4. Kod QR | nic innego nie działa | paczka śladów w kodzie QR |

   Na każdym szczeblu płynie ten sam JSON i wyłącznie hashe.
5. **Odnalezienie:** rodzina zna sekret, więc liczy hashe z ostatnich 48 h i szuka ich w swojej bazie. Wynik to np. „Kamila: widziano 12 min temu, ok. 15 m (1 skok)”. Gdy nic nie ma, apka pisze „Brak sygnału w siatce (nie znaleziono nie znaczy zaginęła)”.
6. **Daj znać bliskim:** szukana osoba jednym dotknięciem wysyła „Wszystko w porządku”, „Potrzebuję pomocy” albo „Potrzebna pomoc medyczna”. Status idzie siatką jako zwykły anonimowy wpis z jej hashem i jej pozycją GPS, więc po drodze nikt nie wie, czyj to status. Rodzina widzi np. „Prosi o pomoc, 3 min temu (2 skoki)”.
7. **Szukaj w pobliżu:** na miejscu rodzina otwiera ekran, który prowadzi do osoby:
   - gdy telefon słyszy ją na żywo: „NA ŻYWO”, odległość z siły sygnału, kolor od niebieskiego do czerwonego i coraz częstsza wibracja;
   - gdy jej nie słyszy: wyraźny **ostatni zapis lokalizacji** z godziną, strzałka z kompasu, odległość i kierunek do miejsca zapisu (działa w trybie samolotowym).
8. **Ratownicy** dostają token z hashami tylko z wybranych 6 godzin, a nie stały sekret.

## Architektura

```
 iPhone A (szukana)          iPhone B (przechodzień)          iPhone C (rodzina)
 nadaje beacon 0DA1…  ──BLE──▶ zapisuje „widziałem” + GPS ──Multipeer / GATT──▶ zna sekret,
                                    │                                          liczy hashe
                                    └──── internet? ──▶ skrzynka online ◀──── i znajduje ślad
                                                        (tylko hashe)
```

| Katalog | Co jest w środku |
|---|---|
| `ios/` | aplikacja iOS w Swift: beacon BLE, wymiana Multipeer i GATT, baza wpisów, mapa, kody QR, Diagnostyka |
| `shared/` | wzorcowa implementacja protokołu w TypeScript z testami i wektorami testowymi, z których korzysta też apka |
| `app/` | webowy symulator siatki na mapie Warszawy: skupiska do 1500 osób i tramwaj, który łączy stadion z resztą siatki; pokazuje, po ilu minutach ślad dociera do rodziny |
| `server/` | skrzynka śladów online (szczebel 3), przechowuje tylko hashe i kasuje je po 48 h |
| `docs/` | [opis protokołu](docs/protokol.md) |

Najważniejsze szczegóły protokołu:

- `beaconId` = pierwsze 14 bajtów `HMAC-SHA256(sekret, numer okna)`, okno 15 min (w trybie demo 30 s);
- UUID beaconu = `0DA1` + `beaconId`, bo iOS pozwala nadawać tylko UUID serwisu;
- wymiana `digest` → `batch` → `done`, maks. 200 identyfikatorów w digest, 50 wpisów w paczce, maks. 10 skoków;
- opcjonalne pole `status` (`ok`, `help`, `medical`) we wpisie wysłanym przez samą osobę;
- wpisy wygasają po 48 h, odległość z RSSI to zawsze przybliżenie.

## Technologie i licencje

| Część | Technologie | Licencja |
|---|---|---|
| Aplikacja iOS | Swift 5, SwiftUI, CoreBluetooth, MultipeerConnectivity, Network, CoreLocation, CryptoKit, MapKit, AVFoundation, CoreImage (tylko frameworki Apple, zero zewnętrznych bibliotek) | frameworki Apple na licencji Apple SDK |
| Budowanie iOS | XcodeGen, GitHub Actions (`macos-latest`) | XcodeGen: MIT |
| Protokół (`shared/`) | TypeScript, Node.js (Web Crypto, `node:test`) | TypeScript: Apache 2.0, Node.js: MIT |
| Symulator (`app/`) | React 18, Vite, Leaflet, Vitest | React: MIT, Vite: MIT, Leaflet: BSD-2-Clause, Vitest: MIT |
| Mapa w symulatorze | kafelki OpenStreetMap | dane © współtwórcy OpenStreetMap, ODbL |
| Serwer (`server/`) | Node.js 22 (`node:http`, wbudowany `node:sqlite`), hosting Render | Node.js: MIT |
| Wgrywanie na iPhone’a | Sideloadly, iTunes (sterowniki Apple dla Windows) | narzędzia zewnętrzne, nie są częścią repozytorium |

Nasz kod jest na licencji MIT, pełny tekst w pliku [`LICENSE`](LICENSE).

## Instalacja i uruchomienie

### Symulator

Wersja online: https://moai-pl.github.io/bhlmoaisoftware2026/

Scenariusze:

- **Miasto w czasie alarmu** (domyślny): ludzie w skupiskach po obu stronach Wisły (przystanek przy Muzeum Narodowym, szkoła, schron, osiedle, ulice, stadion z meczem). Szukana osoba czeka na przystanku, rodzina jest na stadionie. Skupiska to osobne siatki, dopóki tramwaj nie przejedzie przez Most Poniatowskiego pod stadion; wtedy cały stadion dołącza do siatki, a ślad dociera do rodziny w kilka sekund, najwyżej w 10 skokach jak w protokole.
- **Ewakuacja dworca** i **ludzie rozproszeni po Pradze**: jak wcześniej, 50–200 osób.

Lokalnie (Node.js 22+):

```
npm install
npm run dev
```

### Testy protokołu, symulatora i serwera

```
npm test
```

### Serwer

```
npm run start -w server
```

Działająca skrzynka: https://odnalezieni-skrzynka.onrender.com (adres główny zwraca stan i liczbę śladów). Konfiguracja wdrożenia na Render jest w `render.yaml`, każdy push na `main` wdraża się sam. Na darmowym planie baza znika po uśpieniu serwera.

### Aplikacja iOS bez Maca

1. Każdy push w `ios/**` buduje apkę w GitHub Actions (workflow „Budowanie iOS”). Z zakładki Actions pobierz artefakt `Odnalezieni-unsigned-ipa` i rozpakuj `Odnalezieni-unsigned.ipa`.
2. Na Windows zainstaluj iTunes ze strony Apple (nie ze Sklepu Microsoft), żeby system widział iPhone’a.
3. Zainstaluj Sideloadly, podłącz iPhone’a kablem, wybierz plik `.ipa`, wpisz swoje Apple ID i kliknij Start. Telefon musi mieć internet na czas instalacji.
4. Na iPhonie: Ustawienia → Ogólne → VPN i urządzenia → zaufaj deweloperowi.
5. Na iPhonie: Ustawienia → Prywatność i ochrona → Tryb dewelopera → włącz i uruchom ponownie.

Podpis z darmowego Apple ID jest ważny 7 dni.

### Pokaz na kilku telefonach

1. Na każdym telefonie otwórz apkę i zezwól na Bluetooth, lokalizację i sieć lokalną.
2. W zakładce Status włącz **Tryb demo (30 s)** na wszystkich telefonach: identyfikator zmienia się co 30 s, a przy złapaniu sygnału pojawia się duży komunikat i wibracja. Rodzina z wyłączonym trybem demo nie rozpozna osoby, która nadaje w trybie demo.
3. Sparuj rodzinę: na telefonie osoby szukanej pokaż kod QR, a na telefonie rodziny w zakładce Bliscy zeskanuj go.
4. Włącz tryb samolotowy z włączonym Bluetooth i Wi-Fi. Gdy telefony są blisko siebie, ślad przechodzi od osoby szukanej przez przechodnia do rodziny i pojawia się na mapie.
5. Zakładka Diagnostyka pokazuje na żywo nadawane i odebrane identyfikatory, połączenia i wymiany.

## Ograniczenia prototypu

- Apka działa na pierwszym planie, bo iOS ogranicza Bluetooth w tle. Do wdrożenia potrzebna jest praca w tle i wersja na Androida (Nearby Connections).
- Jedna wymiana przenosi najwyżej 200 najnowszych brakujących wpisów, żeby zmieściła się w kilka sekund przez sam Bluetooth i oszczędzała baterię. W dużym tłumie starszy ślad (np. sprzed 2 h) może przez to dotrzeć później albo wcale. Do wdrożenia: priorytet dla rzadkich i świeżych śladów.
- Odległość z siły sygnału to zawsze przybliżenie, a pozycja to GPS telefonu, który zapisał ślad. W budynku GPS bywa niedokładny o setki metrów, apka to pokazuje.
- Pozycja we wpisie nie jest szyfrowana. Przechodzień widzi współrzędne miejsca, ale nie wie, czyj to ślad. Do wdrożenia: szyfrowanie pozycji kluczem publicznym rodziny (Curve25519).
- Status bliskiej osoby pokazuje się jako komunikat z wibracją w otwartej apce, w trybie demo. Do wdrożenia: powiadomienia systemowe, także gdy apka jest w tle.
- Wpisy nie są podpisane. Identyfikatora nie da się podrobić bez sekretu, ale ktoś mógłby powtórzyć cudzy hash z fałszywą pozycją. Do wdrożenia: podpis telefonu, który zapisał ślad.
- Mapa w trybie samolotowym pokazuje tylko podkład, który telefon wcześniej zapamiętał. Strzałka i odległość w „Szukaj w pobliżu” działają bez mapy.
- Podpis z darmowego Apple ID jest ważny 7 dni.

## Postęp prac

Tablica zadań: [`TASKS.md`](TASKS.md).

## Licencja

MIT, pełny tekst w pliku [`LICENSE`](LICENSE).
