# Odnalezieni

**Gdy w czasie ewakuacji padnie sieć, telefony obok siebie podają sobie ślad, aż dotrze do Twojej rodziny. Bez internetu i bez masztów.**

[![Symulator: skupiska ludzi połączone w siatki, przechodnie przenoszą ślad między nimi, aż dotrze do rodziny](docs/screenshots/symulator-skupiska.jpg)](https://moai-pl.github.io/bhlmoaisoftware2026/)

| Film dla jury (1:35) | Symulator | Prezentacja | Test na telefonach |
|---|---|---|---|
| [problem i trzy pokazy w jednym filmie](prezentacja/odnalezieni-film-calosc.mp4) | [otwórz w przeglądarce](https://moai-pl.github.io/bhlmoaisoftware2026/) | [PDF](prezentacja/Odnalezieni.pdf) · [PPTX](prezentacja/Odnalezieni.pptx) | [zrzuty](#na-prawdziwych-telefonach) · [nagranie 1:54](prezentacja/odnalezieni-test-na-telefonach.mp4) |

**Spis treści:** [Problem](#problem) · [Rozwiązanie](#rozwiązanie) · [Czym się wyróżniamy](#czym-się-wyróżniamy) · [Dla kogo](#dla-kogo-i-jak-to-wdrożyć) · [Zrzuty](#na-prawdziwych-telefonach) · [Stack](#technologie-i-licencje) · [Uruchomienie](#instalacja-i-uruchomienie) · [Ograniczenia](#ograniczenia-prototypu)

---

## Problem

**12:04. Ewakuacja miasta.** Wyją syreny, telefony dostają Alert RCB. Dwie minuty później sieć jest przeciążona i każde połączenie kończy się komunikatem „Brak usługi”.

Ania jest w szkole, mama w pracy, tata stoi w korku. Każde z nich dzwoni, pisze, odświeża. Nic. Rodzina jest kilka kilometrów od siebie, ale nikt nie wie, gdzie jest reszta, bo wszystkie znane nam aplikacje potrzebują internetu.

To już się dzieje:

- **34 godziny bez telefonu i internetu** w Strefie Gazy w październiku 2023 roku. Rodziny przez kilka dni nie wiedziały, czy ich bliscy żyją (NPR, 31.10.2023).
- **Alert RCB w trzech województwach** (lubelskim, podkarpackim i podlaskim) 10 września 2025 roku, gdy nad wschodem Polski były drony (Polsat News, 10.09.2025). We wrześniu 2026 roku syreny wyły w Lublinie (Euronews, 17.09.2026).

## Rozwiązanie

**Odnalezieni** to aplikacja, która zamienia telefony ludzi wokół w siatkę. Działa w trybie samolotowym.

1. **Twój telefon nadaje sygnał.** Przez Bluetooth, także bez internetu. Sygnał zmienia się co 15 minut, więc obcy nie wiedzą, czyj jest.
2. **Obcy pomagają, nie wiedząc komu.** Telefon przechodnia zapisuje „widziałem ten sygnał tu i teraz” i podaje go dalej kolejnym telefonom: w schronie, na ulicy, w tramwaju.
3. **Rodzina dostaje ślad.** Tylko bliscy, którzy wcześniej zeskanowali Twój kod QR, rozpoznają go: „Prosi o pomoc, widziano 3 min temu, ok. 400 m na północ”. Na miejscu ekran „Szukaj w pobliżu” prowadzi do osoby jak gra w ciepło-zimno.

**Do zapamiętania:** obcy niosą ślad, rodzina go czyta, internet nie jest potrzebny.

**Przykład z symulatora:** ludzie w mieście stoją w kilku skupiskach: na przystanku, w schronie, przy sklepie. Telefony w jednym skupisku od razu łączą się w siatkę, ale skupiska są od siebie za daleko na Bluetooth. Łączą je przechodnie: kto przejdzie z jednego skupiska do drugiego, przenosi ślad. Szukana osoba jest w jednym skupisku, rodzina w innym, a ślad dociera do rodziny w kilku skokach.

## Czym się wyróżniamy

Technikę zmiennego kodu Bluetooth znają miliony ludzi z covidowych aplikacji Google i Apple (Exposure Notification). W Anglii i Walii aplikacja NHS zapobiegła ok. milionowi zakażeń w pierwszym roku (Nature Communications, 2023). Bierzemy tę samą sprawdzoną prywatność, ale do innego celu:

| | Aplikacje covidowe Google i Apple | Find My (Apple, Google) | Bridgefy i komunikatory mesh | **Odnalezieni** |
|---|---|---|---|---|
| Działa bez internetu | ❌ raporty idą przez serwer | ❌ znalazca musi mieć internet | ✅ | ✅ **ślad niosą obce telefony** |
| Mówi, gdzie jest człowiek | ❌ ostrzega tylko o kontakcie z chorym | ⚠️ szuka urządzeń w ramach konta | ❌ trzeba wiedzieć, do kogo pisać | ✅ **gdzie i kiedy widziano bliską osobę** |
| Obcy nie wiedzą, kogo mijają | ✅ | ✅ | ❌ | ✅ **kod zmienia się co 15 min** |
| Korzyść dla mnie | dla dobra ogółu, ProteGO Safe pobrało ok. 2% Polaków | znaleźć zgubiony telefon | rozmowa | **znaleźć swoje dziecko** |

## Co potrafi aplikacja

| | |
|---|---|
| **Daj znać bliskim** | Jedno dotknięcie: „Wszystko w porządku”, „Potrzebuję pomocy” albo „Potrzebna pomoc medyczna”. Status idzie tą samą siatką. |
| **Szukaj w pobliżu** | Na miejscu ekran prowadzi do osoby jak w grze w ciepło-zimno: kolor od niebieskiego do czerwonego, coraz częstsza wibracja. |
| **Ostatni zapis lokalizacji** | Gdy sygnału już nie słychać, strzałka i odległość do miejsca, w którym ostatnio widziano osobę. |
| **Bez sieci** | Działa w trybie samolotowym. Gdy ktoś po drodze złapie internet, ślad może dodatkowo pojechać skrzynką online. |

Gdy żadnego śladu nie ma, aplikacja pisze uczciwie: „Brak sygnału w siatce (nie znaleziono nie znaczy zaginęła)”.

## Na prawdziwych telefonach

Zrzuty z testu na trzech iPhone’ach. Telefon Kamili był w trybie samolotowym, a status dotarł do Zuzanny przez telefon Łukasza, co aplikacja pokazuje jako „2 skoki”.

<table>
<tr>
<td align="center" width="25%"><img src="docs/screenshots/03-status-rodzina.jpg" width="200" alt="Bliscy u rodziny: Kamila prosi o pomoc"><br><b>Rodzina dostaje status</b><br>„Prosi o pomoc”, bez internetu</td>
<td align="center" width="25%"><img src="docs/screenshots/05-szukaj-blisko.jpg" width="200" alt="Szukaj w pobliżu: czerwony ekran, mniej niż 1 m"><br><b>Szukaj w pobliżu</b><br>od turkusu przy 20 m do czerwieni tuż obok</td>
<td align="center" width="25%"><img src="docs/screenshots/06-ostatni-zapis.jpg" width="200" alt="Ostatni zapis lokalizacji po utracie sygnału"><br><b>Bez sygnału</b><br>prowadzenie do ostatniego zapisu</td>
<td align="center" width="25%"><img src="docs/screenshots/08-przez-przechodnia.jpg" width="200" alt="Status u Zuzanny z dopiskiem 2 skoki"><br><b>Przez przechodnia</b><br>Kamila → Łukasz → Zuzanna, „2 skoki”</td>
</tr>
</table>

Wszystkie zrzuty z opisem: [docs/screenshots](docs/screenshots/README.md).

## Prezentacja i filmy

W folderze [`prezentacja/`](prezentacja/README.md): **[film dla jury](prezentacja/odnalezieni-film-calosc.mp4)** (1:35, problem i trzy pokazy: symulacja siatki, ślad w tłumie, aplikacja na telefonach), prezentacja w [PDF](prezentacja/Odnalezieni.pdf) i PPTX, nagranie testu na telefonach (1:54) i jego szybsza wersja (57 s).

## Prywatność w prostych słowach

- **Obcy nie wiedzą, komu pomagają.** Widzą tylko losowe znaki, które zmieniają się co 15 minut. Imię i twarz zna wyłącznie rodzina.
- **Nie ma centralnej bazy.** Ślady są tylko na telefonach i znikają po 48 godzinach.
- **Ratownik dostaje tyle, ile trzeba.** Rodzina może przekazać policji albo PCK dostęp do śladów tylko z wybranych 6 godzin.

## Dla kogo i jak to wdrożyć

**Dla kogo:**

- **Rodziny**, które w alarmie są rozdzielone: dzieci w szkole, rodzice w pracy, dziadkowie w domu.
- **Gminy i wojewodowie**: aplikacja może być częścią planu zarządzania kryzysowego obok Alertu RCB. Alert mówi ludziom, co się dzieje, a Odnalezieni pomagają im odnaleźć bliskich.
- **Organizatorzy wydarzeń**: koncerty, juwenalia, festiwale, maratony i stadiony, gdzie sieć pada z przeciążenia co tydzień i ludzie się gubią.
- **Policja, straż i PCK**: rodzina może dać im token ratownika z dostępem do śladów tylko z wybranych 6 godzin.

**Jak to wdrożyć:**

1. **Najpierw na co dzień.** Aplikacja, której nikt nie ma w telefonie, w kryzysie nie pomoże. Dlatego zaczynamy od wydarzeń masowych: organizator poleca aplikację przy bilecie, a znajomi łatwo znajdują się w tłumie. Kiedy przyjdzie alarm, aplikacja już jest na telefonach.
2. **Pilotaż na jednym wydarzeniu.** Mierzymy baterię, zasięg i to, jak szybko ślad dociera do rodziny w prawdziwym tłumie.
3. **Gmina.** Z wynikami pilotażu idziemy do gminy, żeby wpisała aplikację do planu zarządzania kryzysowego i polecała ją w szkołach i urzędach.
4. **Skala.** Android, praca w tle i współpraca z producentami systemów, tak jak przy covidowych aplikacjach Google i Apple.

**Koszt:** prawie żaden. Wszystko działa na telefonach, które ludzie już mają. Nie trzeba stawiać masztów ani budować infrastruktury, a skrzynka online to jedna mała usługa. Dla ludzi aplikacja jest darmowa, bo inaczej siatka nie urośnie.

## Sprawdź w minutę

1. Otwórz [symulator](https://moai-pl.github.io/bhlmoaisoftware2026/). Scenariusz „Skupiska ludzi w mieście” rusza sam.
2. Patrz na pomarańczowe linie: to telefony w zasięgu Bluetooth. Gdy przechodzień połączy dwa skupiska, na górze pojawia się komunikat, a po ok. minucie na dole „Ślad dotarł do rodziny”.
3. Przyciskami po prawej przełączysz inne scenariusze, a suwakami zmienisz liczbę ludzi, zasięg Bluetooth i tempo.

## Kto to zrobił

Drużyna **Moai Software**: Kamila Bąk, Zuzanna Marciniak i Łukasz Konieczny. Projekt na 12. BEST Hacking League, kategoria Software, zadanie „Cyfrowa Tarcza”.

---

Dalej szczegóły dla osób technicznych: protokół, architektura, instalacja i ograniczenia prototypu.

## Jak działa protokół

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
| `app/` | webowy symulator siatki na mapie Warszawy: ludzie chodzą prawdziwymi ulicami wokół Dworca Wileńskiego i przenoszą ślad między skupiskami (do 1500 osób); pokazuje, po ilu minutach ślad dociera do rodziny |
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
| Mapa w symulatorze | kafelki OpenStreetMap, ulice i miejsca z OpenStreetMap zapisane w `app/src/sim/streets.ts` | dane © współtwórcy OpenStreetMap, ODbL |
| Serwer (`server/`) | Node.js 22 (`node:http`, wbudowany `node:sqlite`), hosting Render | Node.js: MIT |
| Wgrywanie na iPhone’a | Sideloadly, iTunes (sterowniki Apple dla Windows) | narzędzia zewnętrzne, nie są częścią repozytorium |

Nasz kod jest na licencji MIT, pełny tekst w pliku [`LICENSE`](LICENSE).

## Instalacja i uruchomienie

### Symulator

Wersja online: https://moai-pl.github.io/bhlmoaisoftware2026/

Scenariusze:

- **Skupiska ludzi w mieście** (domyślny): 220 osób na obszarze 760 × 420 m wokół Dworca Wileńskiego, na prawdziwych ulicach i w prawdziwych miejscach z OpenStreetMap. Ludzie chodzą chodnikami pojedynczo, parami albo w trójkę, zatrzymują się na przystankach, w sklepach, szkołach i na placach zabaw, a po kilku minutach idą dalej. Szukana osoba czeka przy dworcu, rodzina na skwerze ok. 500 m dalej. Skupiska to osobne siatki, dopóki przechodzień nie przeniesie śladu dalej; ślad dociera do rodziny najwyżej w 10 skokach jak w protokole.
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

To prototyp z 24 godzin. Wiemy, czego jeszcze brakuje, i mamy plan:

- **Aplikacja musi być otwarta.** iOS ogranicza Bluetooth w tle. Następny krok: praca w tle i wersja na Androida.
- **Tylko iPhone.** Protokół nie zależy od telefonu i ma testy, więc Android musi tylko przejść te same testy.
- **Odległość jest przybliżona.** Liczymy ją z siły sygnału Bluetooth, a w budynku GPS potrafi się mylić o setki metrów. Aplikacja zawsze pokazuje, jak stara jest informacja.
- **Pozycja i wpisy nie są jeszcze szyfrowane ani podpisane.** Obcy nie wie, czyj to ślad, ale widzi miejsce. Do wdrożenia: szyfrowanie kluczem rodziny i podpis telefonu, który zapisał ślad.
- **W dużym tłumie** jedna wymiana przenosi najwyżej 200 najnowszych śladów, żeby oszczędzać baterię. Starszy ślad może przez to dojść później.
- **Mapa offline** pokazuje tylko to, co telefon zapamiętał wcześniej. Strzałka i odległość działają bez mapy.

### Dlaczego iTunes i Sideloadly

Nikt z nas nie ma Maca, a aplikację na iPhone’a zwykle wgrywa się z Xcode na macOS. Dlatego aplikację budujemy w chmurze (GitHub Actions na Macu), a na telefony wgrywamy ją z Windowsa przez Sideloadly. iTunes jest potrzebny tylko dlatego, że instaluje sterowniki Apple, bez których Windows nie widzi podłączonego iPhone’a. Darmowe konto Apple podpisuje aplikację na 7 dni. Następny krok to płatne konto deweloperskie i TestFlight z publicznym linkiem.

## Licencja

MIT, pełny tekst w pliku [`LICENSE`](LICENSE).
