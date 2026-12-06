# Tablica zadań: Odnalezieni

**Drużyna:** Moai Software (Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny)  
**Projekt:** siatka telefonów, która odnajduje ludzi bez internetu. Telefon nadaje zahaszowany, zmienny identyfikator, telefony w pobliżu zapisują „widziałem” z GPS i podają to dalej, aż ślad dotrze do rodziny.

## Zasady

- Statusy: `zablokowane`, `do wzięcia`, `w trakcie`, `do sprawdzenia`, `gotowe`.
- Najpierw rezerwacja, potem kod: status `w trakcie`, imię i godzina, commit `[oXX] biorę`, `git pull --rebase`, `git push`.
- Pracujemy tylko w plikach z kolumny „Pliki”. Cudzy plik ruszamy po uzgodnieniu.
- Po skończeniu: status `gotowe` (albo `do sprawdzenia`, gdy trzeba sprawdzić na telefonie), godzina końca, odblokowanie zadań, których zależności są już gotowe.
- Tylko gałąź `main`, przed każdym pushem `git pull --rebase`.
- Commity krótko, po polsku, małymi literami, bez kropki, z numerem zadania, np. `[o02] hashe beaconu z testami`.

## Terminy

| Kiedy | Co |
|---|---|
| ndz 11:30 | code freeze |
| ndz 12:00 | mail z prezentacją na katarzyna.kowalska@best.pw.edu.pl, temat [BHL][SW][Moai Software], filmy też osobno (FAQ organizatorów; wysyła człowiek) |
| ndz 12:00 | koniec pracy nad kodem |

## Zadania

Po O01 równolegle idą O02, O03 i O04. Potem równolegle iOS (O05–O10) i symulator (O11–O12).

| ID | P | Zadanie | Zależy od | Pliki | Status | Kto | Start | Koniec |
|---|---|---|---|---|---|---|---|---|
| O01 | P0 | Reset repo: usunięcie starych plików, nowe `.gitignore`, główny `package.json` (workspaces `app`, `shared`, `server`), krótki `README.md`, ta tablica | – | wszystko w głównym katalogu | gotowe | Zuzanna | 19:53 | 19:58 |
| O02 | P0 | Protokół w `shared/`: haszowanie, UUID, id wpisu, walidacja, scalanie, digest/batch, ramki, token ratownika; wektory dla Swifta; `docs/protokol.md` | O01 | `shared/**`, `docs/protokol.md` | gotowe | Łukasz | 19:58 | 20:01 |
| O03 | P0 | Szkielet iOS i budowanie `.ipa` w Actions (bramka 45 min) | O01 | `ios/project.yml`, `ios/Odnalezieni/OdnalezieniApp.swift`, `ios/Odnalezieni/ContentView.swift`, `.github/workflows/ios-build.yml` | gotowe | Kamila | 19:56 | 20:39 |
| O04 | P0 | Szkielet symulatora i deploy na Pages | O01 | `app/package.json`, `app/index.html`, `app/vite.config.ts`, `app/tsconfig.json`, `app/src/main.tsx`, `.github/workflows/deploy-pages.yml` | gotowe | Zuzanna | 19:57 | 19:59 |
| O05 | P0 | iOS: modele, krypto, baza | O02, O03 | `ios/Odnalezieni/Core/Models.swift`, `CryptoEngine.swift`, `SightingStore.swift`, `ios/Odnalezieni/Resources/vectors.json` | gotowe | Zuzanna | 20:40 | 21:00 |
| O06 | P0 | iOS: beacon BLE i GPS | O05 | `ios/Odnalezieni/Mesh/BeaconManager.swift`, `LocationManager.swift` | gotowe | Kamila | 21:02 | 21:04 |
| O07 | P0 | iOS: wymiana przez Multipeer | O05 | `ios/Odnalezieni/Mesh/MeshSyncManager.swift` | gotowe | Zuzanna | 21:01 | 21:04 |
| O08 | P0 | iOS: koordynator i Diagnostyka | O06, O07 | `ios/Odnalezieni/Core/MeshCoordinator.swift`, `ios/Odnalezieni/Views/DiagnosticsView.swift` | gotowe | Kamila | 21:05 | 21:14 |
| O09 | P0 | iOS: Status, Bliscy, QR, token ratownika | O08 | `ios/Odnalezieni/Views/StatusView.swift`, `FollowedView.swift`, `QRCodeViews.swift` | gotowe | Łukasz | 22:16 | 22:25 |
| O10 | P0 | iOS: mapa oraz toasty i wibracje trybu demo | O08 | `ios/Odnalezieni/Views/SightingMapView.swift`, `ios/Odnalezieni/ContentView.swift` | gotowe | Kamila | 22:13 | 22:21 |
| O11 | P0 | Silnik symulatora | O02, O04 | `app/src/sim/engine.ts`, `scenarios.ts`, `engine.test.ts` | gotowe | Łukasz | 20:02 | 20:03 |
| O12 | P0 | Interfejs symulatora | O11 | `app/src/App.tsx`, `app/src/components/*`, `app/src/styles.css` | gotowe | Łukasz | 20:07 | 20:13 |
| O13 | P0 | Test A → B → C na 3 iPhone’ach w trybie samolotowym i poprawki | O09, O10 | poprawki w `ios/` (kto co poprawia, uzgadnia człowiek) | gotowe | Kamila | 23:13 | 00:21 |
| O14 | P1 | Szczebel 2: czysty BLE GATT | O07 | `ios/Odnalezieni/Mesh/GattSyncManager.swift`, `Framing.swift` | do sprawdzenia | Zuzanna | 21:06 | 21:12 |
| O15 | P1 | Szczebel 3: skrzynka online | O02, O05 | `server/**`, `render.yaml`, `ios/Odnalezieni/Core/OnlineBox.swift` | do sprawdzenia | Łukasz | 21:02 | 21:05 |
| O16 | P2 | Szczebel 4: paczka śladów w QR | O09 | `ios/Odnalezieni/Views/BatchQRView.swift` | do sprawdzenia | Zuzanna | 00:09 | 00:31 |
| O17 | P2 | Szyfrowanie pozycji kluczem publicznym (Curve25519). Poza zakresem hackathonu: w README jako ograniczenie, w prezentacji jako następny krok | O13 | `ios/Odnalezieni/Core/CryptoEngine.swift` | zablokowane | | | |
| O18 | P0 | README: problem, rozwiązanie, architektura, technologie i licencje, link do symulatora, instalacja | O10, O12 | `README.md` | gotowe | Kamila | 22:25 | 22:26 |
| O19 | P0 | Prezentacja: treść slajdów, scenka co do minuty, odpowiedzi na pytania jury | O13, O18 | `docs/prezentacja.md` | gotowe | Kamila | 00:27 | 00:28 |
| O20 | P0 | Nagranie wideo scenki (plan awaryjny i link w prezentacji dla preeliminacji) i code freeze 11:30 | O21, O22, O24, O28 | poza repo (`odnalezieni-filmik.mp4`, 1:54) | gotowe | Kamila | 10:40 | 10:45 |
| O21 | P1 | Za dużo wymian: przy 3 telefonach licznik „Wymiany” doszedł do 2958 w ok. 20 min; sprawdzić pętlę digest → batch między telefonami i wymieniać tylko, gdy są nowe wpisy | O13 | `ios/Odnalezieni/Mesh/MeshSyncManager.swift`, `GattSyncManager.swift` | do sprawdzenia | Zuzanna | 00:31 | 00:35 |
| O22 | P1 | Porządek w Bliskich: ta sama osoba dodana drugi raz (QR albo token) nie robi duplikatu, wpisy z wygasłym tokenem ratownika znikają same | O13 | `ios/Odnalezieni/Core/MeshCoordinator.swift` | gotowe | Kamila | 00:31 | 00:33 |
| O23 | P2 | Ikona apki (ciemne tło, pomarańczowy znak siatki) | O13 | `ios/project.yml`, `ios/Odnalezieni/Resources/Assets.xcassets/**` | gotowe | Kamila | 02:26 | 02:28 |
| O24 | P1 | Ekran powitalny przy pierwszym uruchomieniu: imię, które zobaczą bliscy, i „jak to działa” w 3 krokach | O13 | `ios/Odnalezieni/Views/OnboardingView.swift`, jedna linia w `ios/Odnalezieni/ContentView.swift` (zgoda Kamili jest) | do sprawdzenia | Łukasz | 00:36 | 00:37 |
| O25 | P1 | Symulator: start od razu ze 150 osobami, duże liczby czytelne z daleka, wyraźny komunikat „ślad dotarł do rodziny po X min” | O12 | `app/src/**` | gotowe | Zuzanna | 00:43 | 00:48 |
| O26 | P0 | Slajdy graficznie na podstawie `docs/prezentacja.md`, z filmikiem i screenami z testów | O19, O20 | poza repo | w trakcie | Zuzanna | 05:35 | |
| O27 | P0 | Próba generalna i mail z prezentacją do 11:45 (później, po pracy w apce) | O20, O26 | – | zablokowane | | | |
| O28 | P1 | Bliscy: przy osobie odległość i kierunek od Ciebie (np. „ok. 120 m na północny wschód”), liczone z GPS bez internetu | O13 | `ios/Odnalezieni/Views/FollowedView.swift` | gotowe | Łukasz | 00:32 | 00:34 |
| O29 | P1 | Mapa: przycisk „pokaż mnie i bliskich” (wyśrodkowanie), w trybie demo anonimowe ślady domyślnie ukryte, żeby czerwona pinezka była od razu widoczna | O13 | `ios/Odnalezieni/Views/SightingMapView.swift` | gotowe | Kamila | 02:08 | 02:11 |
| O30 | P0 | Niezawodność: po powrocie do apki (blokada ekranu, inna apka) Bluetooth, Multipeer i GPS same startują od nowa; stara pozycja GPS dostaje większy okrąg niepewności zamiast udawać świeżą | O13 | `ios/Odnalezieni/Core/MeshCoordinator.swift`, `ios/Odnalezieni/Mesh/LocationManager.swift` | gotowe | Łukasz | 01:24 | 01:27 |
| O31 | P0 | Niezawodność wymiany: paczki tylko z 200 najnowszymi brakującymi wpisami (dziś przy ponad 200 wpisach telefon wysyła wszystko i GATT nie mieści się w 15 s), w trybie demo GATT ponawia połączenie po 10 s zamiast 30 s; ta sama zmiana w `shared/` z testem | O21 | `ios/Odnalezieni/Core/SightingStore.swift`, `ios/Odnalezieni/Mesh/GattSyncManager.swift`, `shared/src/sync.ts`, `shared/test/sync.test.ts` | do sprawdzenia | Zuzanna | 00:38 | 00:41 |
| O32 | P1 | Odporność na odmowy: bez zgody na Bluetooth, lokalizację albo aparat apka się nie wysypuje i mówi po polsku, co włączyć (Status, Bliscy, skaner QR); test na telefonie z odmowami | O24 | `ios/Odnalezieni/Views/StatusView.swift`, `FollowedView.swift`, `QRCodeViews.swift` | do sprawdzenia | Łukasz | 01:06 | 01:08 |
| O33 | P1 | Test wymiany bez telefonów: model zasad z O21 i O31 (digest tylko przy brakach, zbieranie zmian przez 1 s, limit 200) na 3–5 telefonach w Node | O21, O31 | `shared/test/mesh.test.ts` | gotowe | Zuzanna | 00:58 | 01:01 |
| O34 | P0 | Bateria i log z testu na 3 telefonach: GATT łączy się z tym samym telefonem co 10 s nawet bez nowych wpisów („Połączono/Rozłączono z ble-86fd” co 10 s, kilka „GATT: koniec czasu”); 10 s tylko po błędzie albo gdy coś przeszło, inaczej 30 s; do tego neutralny status „Widziano” zamiast „Widziana” (Łukasz też dostaje „Widziana”) | O31 | `ios/Odnalezieni/Mesh/GattSyncManager.swift`, `ios/Odnalezieni/Core/Models.swift` | do sprawdzenia | Zuzanna | 02:17 | 02:19 |
| O35 | P0 | Krótkie wyjście z apki (Centrum sterowania, zrzut ekranu, „Powrót do apki po 0 s” w logu) nie może zrywać Multipeer: restart tylko po tle dłuższym niż 5 s albo gdy nie ma połączonych telefonów; w Statusie poprawna odmiana „1 telefon / 2 telefony / 5 telefonów obok” i „wpis / wpisy / wpisów” | O30 | `ios/Odnalezieni/Core/MeshCoordinator.swift` (za zgodą Kamili), `ios/Odnalezieni/Views/StatusView.swift` | gotowe | Łukasz | 02:18 | 02:20 |
| O37 | P0 | „Daj znać bliskim”: szukana osoba jednym dotknięciem wysyła status (wszystko w porządku / potrzebuję pomocy / potrzebna pomoc medyczna) jako anonimowy wpis ze swoim hashem i swoim GPS; pole `status` w protokole, skrzynce i modelu apki, API dla ekranów: `PersonStatus`, `coordinator.sendStatus(_:)`, `coordinator.lastSentStatus`, `coordinator.latestStatus(for:)`, `coordinator.liveSignal(for:)` | O34, O35 | `shared/**`, `server/**`, `docs/protokol.md`, `ios/Odnalezieni/Core/Models.swift`, `ios/Odnalezieni/Core/MeshCoordinator.swift`, `ios/Odnalezieni/Mesh/BeaconManager.swift`, jedna funkcja w `ios/Odnalezieni/Core/SightingStore.swift` (plik Zuzanny, Zuzanna śpi, zmiana tylko `latest(matching:withStatusOnly:)`) | gotowe | Kamila | 02:39 | 02:42 |
| O36 | P0 | Ekrany: w Statusie 3 duże przyciski „Daj znać bliskim” (wysłane: godzina i kolor); w Bliskich status osoby na kolorowo; przy osobie przycisk „Szukaj w pobliżu”: pełny ekran z odległością na żywo („ok. 4 m”), kolor od zimnego do gorącego, wibracja coraz częstsza, „Brak sygnału” po 10 s ciszy; korzysta z API z O37 | O37 (tylko API, można zacząć od razu) | `ios/Odnalezieni/Views/StatusView.swift`, `ios/Odnalezieni/Views/FollowedView.swift`, nowy `ios/Odnalezieni/Views/NearbySearchView.swift` | gotowe | Łukasz | 02:44 | 02:48 |
| O38 | P0 | „Szukaj w pobliżu” bez sygnału na żywo: prowadzi do OSTATNIEGO ZAPISU LOKALIZACJI osoby (wyraźnie podkreślone, że to nie pozycja na żywo): czas zapisu, strzałka z kompasu, odległość i kierunek z GPS, dokładność; po dojściu na miejsce „rozejrzyj się” | O36 | `ios/Odnalezieni/Views/NearbySearchView.swift` (plik Łukasza, zmiana na prośbę Kamili) | gotowe | Kamila | 03:17 | 03:25 |
| O39 | P1 | Licencje: usunąć nieużywany `react-leaflet` (licencja Hippocratic 2.1) z symulatora i z tabeli w README, dodać plik `LICENSE` (MIT, Moai Software) | – | `app/package.json` (zgoda Zuzanny), `README.md`, nowy `LICENSE` | gotowe | Kamila | 03:49 | 03:50 |
| O40 | P1 | Spójność szukania: ramka odległości w Bliskich bierze `latestLocatedSighting` (jak „Szukaj w pobliżu”); strzałka w Bliskich obraca się z kompasem (`Compass` z `NearbySearchView.swift`, zgoda Kamili); stopka w „Szukaj w pobliżu” zależy od trybu: na żywo „z siły sygnału”, ostatni zapis „z GPS” | O38 | `ios/Odnalezieni/Views/FollowedView.swift`, `ios/Odnalezieni/Views/NearbySearchView.swift` (tylko stopka) | gotowe | Łukasz | 03:53 | 03:55 |
| O41 | P0 | Prezentacja i filmik na papierze: w `docs/prezentacja.md` prawdziwe imiona, nowa scenka (status, „Szukaj w pobliżu”, 1 skok), scenariusz filmiku i testów; w README miejsce na screeny | O40 | `docs/prezentacja.md`, `README.md`, nowy `docs/screenshots/` | gotowe | Kamila | 05:13 | 10:39 |
| O42 | P1 | Symulator: skupiska ludzi w mieście, siatka wszyscy-ze-wszystkimi, tramwaj przez Most Poniatowskiego łączy stadion z resztą siatki; nowy scenariusz „Miasto w czasie alarmu”, stare bez zmian | O41 | `app/src/sim/engine.ts`, `app/src/sim/scenarios.ts`, `app/src/sim/engine.test.ts`, `app/src/components/**`, `app/src/App.tsx`, `app/src/styles.css`, `docs/prezentacja.md`, `README.md` (symulator) | gotowe | Zuzanna | 06:32 | 07:04 |
| O43 | P1 | README przyjazny dla każdego: wstęp z historią, „jak to działa” w trzech krokach prostym językiem, zrzut symulatora na górze; część techniczna bez zmian w treści, niżej | O42 | `README.md`, nowy `docs/screenshots/symulator-miasto.jpg` | gotowe | Zuzanna | 07:19 | 07:21 |
| O44 | P1 | Plan prezentacji: przez cały czas mówi Zuzanna (Kamila i Łukasz grają w pokazie i obsługują symulator), slajd 5 z kadrami z filmu 3D, dopóki nie ma zrzutów z testu | O43 | `docs/prezentacja.md` | gotowe | Zuzanna | 07:23 | 07:26 |
| O45 | P2 | Symulator na telefonie: mniejsze kafelki z liczbami i wyższa mapa poniżej 520 px, żeby kafelki nie zasłaniały tramwaju i stadionu | O42 | `app/src/styles.css` | gotowe | Zuzanna | 07:27 | 07:27 |
| O46 | P1 | Symulator bez stadionu: domyślny scenariusz „Skupiska ludzi w mieście” (losowe skupiska, przechodnie między nimi), obszar 760 × 420 m, mapa bliżej i wyraźne linie połączeń | O42 | `app/src/sim/scenarios.ts`, `app/src/sim/engine.ts`, `app/src/sim/engine.test.ts`, `app/src/App.tsx`, `app/src/components/**`, `README.md`, nowy `docs/screenshots/symulator-skupiska.jpg` | gotowe | Zuzanna | 08:32 | 08:44 |
| O47 | P0 | Wgranie O40 na telefon Zuzanny i przygotowanie trzech telefonów do testów (instrukcja niżej) | O40 | – | gotowe | Kamila | 08:36 | 08:40 |
| O48 | P0 | Test 1 i Test 2 na trzech telefonach według `docs/prezentacja.md`, nagrania ekranu do filmiku i zrzuty 01–08 | O47 | – | gotowe | Kamila | 08:55 | 10:33 |
| O49 | P0 | Zrzuty 01–08 w `docs/screenshots`, statusy O14–O40 po testach, zrzuty i nagrania przekazane Zuzannie do slajdu 5 i filmiku | O48 | `docs/screenshots/**`, `TASKS.md` | gotowe | Kamila | 10:35 | 10:39 |
| O50 | P1 | Symulator: realistyczne skupiska i ruch ludzi (ulice zamiast latania po polu, przystanki, wejścia, chodzenie grupkami, postoje), czytelniejszy wygląd siatki połączeń | O46 | nowe `app/src/sim/crowd.ts` i `app/src/sim/streets.ts` (ulice z OpenStreetMap), `app/src/sim/scenarios.ts`, `app/src/sim/engine.ts`, `app/src/sim/engine.test.ts`, `app/src/components/SimMap.tsx` | gotowe | Łukasz | 08:47 | 09:01 |
| O51 | P1 | Scenariusz prezentacji bez stadionu: slajdy 3, 5, 6, 7 i 8 opisują symulator ze skupiskami, nowy zrzut na slajdzie 8 | O46 | `docs/prezentacja.md` | gotowe | Zuzanna | 08:52 | 08:56 |
| O52 | P0 | Film 3D do maila: wszystko w szarościach, połączeni ludzie i linie połączeń w mocnym kolorze widocznym z daleka, maks. 20 s | – | poza repo (`odnalezieni-3d-mail.mp4`) | do sprawdzenia | Łukasz | 09:30 | 09:39 |
| O53 | P0 | Prezentacja od nowa (zamiast obecnej, która wygląda sztucznie i jest niezrozumiała dla widowni): prosta historia pod jury, duże obrazy, mało tekstu, miejsca na zrzuty z testów | – | poza repo (`Odnalezieni.pptx`) | do sprawdzenia | Łukasz | 09:30 | 09:39 |
| O54 | P0 | Prezentacja i filmy w repo, żeby cała drużyna pracowała na tej samej wersji: PPTX ze zrzutami na slajdzie 5 i poprawionym slajdem 7, PDF, film 3D, filmik z testów i jego szybka wersja na finał | O53 | nowy folder `prezentacja/` | gotowe | Kamila | 11:11 | 11:11 |
| O55 | P0 | README zgodny ze stanem repo: opis symulatora po przejściu na ulice z OpenStreetMap, dane OSM w tabeli licencji, dokładniejszy opis testu, link do prezentacji i filmów | O54 | `README.md` | gotowe | Kamila | 11:23 | 11:23 |
| O56 | P0 | Jeden film dla jury z trzema pokazami (problem, symulacja siatki, tłum, telefony) i slajd z porównaniem do aplikacji covidowej Google i Apple | O54 | `prezentacja/**` | gotowe | Zuzanna | 11:33 | 11:45 |
| O57 | P0 | README dla jury: na początku problem i rozwiązanie, potem zrzuty, linki, stack i uruchomienie | O55 | `README.md` | gotowe | Zuzanna | 11:33 | 11:45 |

## Kiedy zadanie jest gotowe

| ID | Gotowe, gdy |
|---|---|
| O01 | w repo jest tylko nowa struktura, `TASKS.md` wypchnięte |
| O02 | `npm test -w shared` przechodzi, `vectors.json` zapisany (min. 5 przypadków, w tym granica okna i okno 30 s) |
| O03 | zielony build, artefakt `.ipa`, człowiek potwierdza uruchomienie na iPhonie |
| O04 | pusta strona „Odnalezieni” buduje się i jest na GitHub Pages |
| O05 | HMAC zgodny z wektorami, zapis i odczyt JSON, deduplikacja i wygasanie |
| O06 | nadaje UUID `0DA1…`, wykrywa inne, liczy odległość, zapisuje wpisy z GPS |
| O07 | dwa telefony same się łączą i wymieniają digest → batch → done |
| O08 | wszystko spięte, żywe logi, tryb demo, test wektorów |
| O09 | parowanie QR między 2 telefonami, status bliskich, eksport i import tokenu |
| O10 | pinezki bliskich z czasem i skokami, wyraźne toasty |
| O11 | 50–200 osób, przekazywanie śladu, czas dotarcia do rodziny, test |
| O12 | płynna mapa, suwaki, statystyki, podgląd pakietu, działa na Pages |
| O13 | scenka działa bez internetu |
| O14 | wymiana działa przy wyłączonym Wi-Fi |
| O15 | telefon z internetem wysyła ślady, rodzina online je znajduje, serwer widzi tylko hashe |
| O16 | skan kodu dodaje wpisy jak z siatki |
| O17 | pośrednicy nie widzą współrzędnych |
| O18 | kompletne, po polsku |
| O19 | gotowe na 5 minut |
| O20 | wideo jest, ostatni push przed 11:30 |
| O21 | przy 3 telefonach licznik wymian rośnie tylko wtedy, gdy przybywa wpisów, ślad dalej dociera A → B → C |
| O22 | brak duplikatów na liście Bliskich, wygasłe tokeny nie zostają na liście |
| O23 | ikona widoczna na ekranie głównym iPhone’a |
| O24 | nowy telefon pyta o imię, potem pokazuje 3 kroki, drugi raz już nie |
| O25 | symulator na Pages startuje gotowy do pokazu, liczby widać z 5 m |
| O26 | PDF i PPTX gotowe, wideo działa na slajdzie |
| O27 | całość mieści się w 5 min, mail wysłany |
| O28 | przy bliskim widać odległość i kierunek od mojego telefonu, działa w trybie samolotowym |
| O29 | po wejściu w Mapę od razu widać bliskich, przycisk wraca do nich po przesunięciu mapy |
| O30 | po zablokowaniu i odblokowaniu telefonu wymiana A → B → C działa bez ponownego uruchamiania apki |
| O31 | przy ponad 200 wpisach wymiana GATT kończy się w 15 s, `npm test -w shared` przechodzi |
| O32 | przy każdej odmowie widać jasny komunikat, apka działa dalej |
| O33 | brak pętli, ślad dociera A → B → C, licznik wymian rośnie tylko przy nowych wpisach, `npm test -w shared` przechodzi |
| O34 | przy 2 telefonach bez nowych wpisów GATT łączy się najwyżej co 30 s, w logu brak serii „koniec czasu”, przy osobie „Widziano …” |
| O35 | po zrzucie ekranu i Centrum sterowania „Połączone telefony” się nie zerują, liczniki odmieniają się poprawnie |
| O37 | Kamila klika „Potrzebuję pomocy” w trybie samolotowym, po przejściu Łukasza u Zuzi przy Kamili widać ten status z godziną i liczbą skoków; testy `npm test` przechodzą |
| O36 | u Zuzi „Szukaj w pobliżu” przy Kamili pokazuje odległość, która maleje przy podchodzeniu, telefon wibruje coraz częściej |
| O38 | u Zuzi daleko od Kamili ekran pokazuje „OSTATNI ZAPIS LOKALIZACJI” z czasem, strzałka obraca się razem z telefonem i wskazuje miejsce zapisu, odległość maleje przy podchodzeniu |
| O39 | `npm test` i `npm run build -w app` przechodzą, GitHub pokazuje licencję MIT przy repo |
| O40 | gdy najnowszy ślad jest bez GPS, Bliscy i „Szukaj w pobliżu” pokazują ten sam ślad z GPS; strzałka w Bliskich obraca się z telefonem |
| O41 | prezentacja i scenariusz bez fikcyjnych imion, mieszczą się w 5 min, README ma sekcję ze screenami |
| O42 | na GitHub Pages symulator pokazuje skupiska i tramwaj, który łączy stadion z resztą siatki; stare scenariusze działają jak wcześniej, testy przechodzą |
| O43 | osoba nietechniczna po pierwszym ekranie README wie, jaki problem rozwiązujemy i jak; linki do symulatora działają, część techniczna jest kompletna |
| O44 | tabela „Kto mówi” i opisy slajdów zgadzają się z notatkami w PPTX; jasne, co zrobić ze zrzutami po teście |
| O45 | na ekranie 375 px kafelki zajmują najwyżej jedną trzecią wysokości mapy, a tramwaj i stadion są widoczne; desktop bez zmian |
| O46 | po otwarciu strony rusza scenariusz ze skupiskami, nie ma stadionu ani tramwaju; ślad dociera do rodziny w najwyżej 10 skokach; testy przechodzą |
| O47 | na trzech telefonach ta sama wersja apki, tryb demo włączony, u Zuzanny Kamila w Bliskich |
| O48 | są zrzuty 01–08 i nagrania ujęć 1–7; zapisane, przy ilu metrach ekran „Szukaj w pobliżu” jest żółty i czerwony |
| O49 | zrzuty w repo, statusy zadań „do sprawdzenia” zgodne z wynikiem testów, Zuzanna ma `screen-1`–`screen-3` i nagrania |
| O50 | w „Skupiskach ludzi w mieście” ludzie chodzą chodnikami prawdziwych ulic i stoją w prawdziwych miejscach, siatka jest czytelna, testy przechodzą |
| O51 | w `docs/prezentacja.md` nie ma stadionu ani tramwaju w opisie slajdów i symulatora; opis filmu 3D bez zmian |
| O52 | film trwa najwyżej 20 s, z daleka widać, kto jest połączony, a reszta jest szara |
| O53 | 10 slajdów najwyżej, każdy czytelny z końca sali w 3 sekundy, zrzuty z testów na swoich miejscach, PDF i PPTX |
| O54 | w `prezentacja/` są PPTX, PDF i trzy filmy, opis w `prezentacja/README.md` |
| O55 | README nie opisuje losowych skupisk, każde zdanie o teście zgadza się z nagraniami |
| O56 | film trwa poniżej 2 min i jest zrozumiały bez prezentacji, slajd z porównaniem jest widoczny w PDF |
| O57 | po pierwszym ekranie README wiadomo, jaki jest problem i rozwiązanie, są zrzuty, linki i instrukcja uruchomienia |

## Plan dnia (niedziela)

Mail z prezentacją wysyłamy **11:15–11:30**, bo regulamin daje czas tylko do 11:45. Code freeze 11:30. Zuzanna mówi całe 5 minut, więc ma pierwszeństwo na próbę.

| Godzina | Zuzanna | Kamila | Łukasz |
|---|---|---|---|
| 8:40–8:55 | O46 symulator | O47 telefon Zuzanny | ustawia swój telefon |
| 8:55–9:30 | Test 1 (filmuje ujęcie 6a), Test 2 (rodzina, nagrywa ekran) | prowadzi testy, gra osobę szukaną | rodzina w Teście 1, przechodzień w Teście 2 |
| 9:30–10:15 | slajd 5 ze zrzutami, montaż filmiku, PDF | O49 i sekcja ze screenami w README (O41) | udostępnianie ekranu w sali, odległości kolorów, odpowiedzi dla jury |
| 10:15–11:00 | próba ze stoperem 2–3 razy | próba pokazu | próba pokazu i symulatora |
| 11:00–11:15 | filmik i film 3D na dysk z linkiem, PDF ostatecznie | ostatni commit, przegląd repo | PDF, linki i kod QR na innym urządzeniu |
| 11:15–11:30 | 💻 wysyła mail | sprawdza, czy mail doszedł | sprawdza, czy mail doszedł |

Jeśli coś nie działa przez 5 minut, nagrywamy to, co działa, i idziemy dalej. Nowy film 3D tylko wtedy, gdy zostanie czas po próbie.

### O47 krok po kroku

Telefony Kamili i Łukasza mają już O40 (wgrane w nocy). Telefon Zuzanny ma starą wersję O36, bez ekranu „ostatni zapis lokalizacji” (O38) i strzałki z kompasem (O40), a w Teście 2 to właśnie Zuzanna jest rodziną i sprawdza te ekrany. Dlatego podłączamy tylko jej telefon. Wszystkie trzy telefony muszą mieć tę samą wersję, żeby wynik testu był pewny.

1. Telefon Zuzanny kablem do laptopa Kamili, odblokowany. Na telefonie „Zaufaj” i kod telefonu.
2. Sideloadly: w polu „iDevice” telefon Zuzanny (jeśli go nie ma, odświeżanie obok).
3. Ikona IPA: `Pulpit\Odnalezieni-ipa\o40\Odnalezieni-unsigned.ipa`.
4. Apple ID ten sam co przy pozostałych telefonach, Start. Hasło wpisuje człowiek.
5. W logu „Done”. Jeśli apka się nie otwiera: Ustawienia → Ogólne → VPN i zarządzanie urządzeniem → zaufaj profilowi.
6. W apce Zuzanny: Tryb demo włączony, w Bliskich zeskanowany kod QR Kamili.
7. Na wszystkich trzech telefonach: Tryb demo włączony, Tryb niskiego zużycia i „Nie przeszkadzać” wyłączone, apka otwarta.
8. Kamila: tryb samolotowy, potem z powrotem włączony Bluetooth. Zuzanna na czas Testu 1: tryb samolotowy i wyłączony Bluetooth, żeby jej telefon nie złapał statusu przed Testem 2 (inaczej nie będzie „1 skoku”).
