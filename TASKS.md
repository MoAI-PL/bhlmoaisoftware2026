# Tablica zadań

**Drużyna:** Moai Software (Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny)  
**Koncept (od sob 20:00, Faza 6):** „Odnalezieni”, czyli siatka telefonów bez internetu. Telefon zgubionej osoby nadaje zmienny, zahaszowany identyfikator, przechodnie zapisują „widziałem” z GPS i podają dalej, aż ślad dotrze do rodziny. Bez internetu i bez serwera. Fazy 0–5 to poprzednie pomysły.

> Dzielimy pracę na **zadania**, nie na role. Każdy bierze to, co jest „do wzięcia”.

## Jak to działa

| Status | Znaczenie |
|---|---|
| zablokowane | czeka na zadania z kolumny „Zależy od” |
| do wzięcia | wszystkie zależności są gotowe, można brać |
| w trakcie | ktoś pracuje (kolumna „Kto” + godzina startu) |
| do sprawdzenia | zrobione, czeka na szybki test drugiej osoby |
| gotowe | wypchnięte na `main` i działa |
| anulowane (zmiana pomysłu) | nie robimy, zostało po poprzednim pomyśle |

**Branie zadania (max 60 s):**
1. `git pull`
2. Zmień status na „w trakcie”, wpisz imię i godzinę w „Start”.
3. `git commit -am "[t13] biorę" && git push` (od razu! kto pierwszy wypchnie, ten ma zadanie).
4. Gdy skończysz: status „gotowe”, wpisz godzinę w „Koniec”, a potem **odblokuj** zadania, które czekały na Twoje: jeśli wszystkie ich zależności są gotowe, zmień je z „zablokowane” na „do wzięcia”.

**Zasady:**
- Jedna osoba ma **jedno** zadanie w trakcie naraz.
- Zadanie > 2 h? Podziel je na mniejsze (np. T13a, T13b).
- Utknąłeś na 30 min? Napisz na czacie, zostaw „w trakcie” z dopiskiem „pomoc?”.
- Priorytet: **P0** = bez tego nie ma demo, **P1** = mocno podnosi ocenę, **P2** = efekt „wow” / jeśli zostanie czas.
- Gałęzie: `t13-sync-server`, krótkie PR-y albo mały commit prosto na `main`. Nie zostawiamy `main` zepsutego.
- Opisy commitów: bardzo krótko, po polsku, małymi literami i po ludzku, jak wiadomość do kolegi. Bez kropki na końcu i bez wyliczanek po dwukropku. Np. `[t17] zgłoszenie w 3 dotknięciach`, `poprawka mapy na telefonie`. Dotyczy też commitów robionych przez narzędzia, z których korzystamy.

---

## Terminy

| Kiedy | Co | Status |
|---|---|---|
| sob 12:00 | Start | gotowe |
| **sob 14:00** | **Mail z linkiem do repo** (T02) | gotowe |
| sob ~20:00 | Główna ścieżka demo działa end-to-end (punkt kontrolny) | |
| ndz 08:00 | Feature freeze: od teraz tylko poprawki, dokumentacja i prezentacja | |
| ndz 11:00 | Ostatni deploy, demo nagrane | |
| **ndz 11:45** | **Mail z prezentacją** (T52) | |
| **ndz 12:00** | **Koniec. Commity po 12:00 są ignorowane** | |
| ndz 12:00–13:00 | Preeliminacje: jury przy stanowisku, demo na żywo + kod | |
| ndz 13:15 | Ogłoszenie finalistów (max 10) | |
| ndz 13:30 | Finały: 5 min prezentacji + 3 min pytań | |
| ndz 16:30 | Wyniki | |

---

## Faza 0: Start (sob 12:00–14:00)

| ID | P | Zadanie | Zależy od | Status | Kto | Start | Koniec |
|---|---|---|---|---|---|---|---|
| T01 | P0 | Wybór pomysłu, nazwy projektu, scenariusza demo (15 min, cała trójka) | – | gotowe | Kamila, Zuzia, Łukasz | 12:30 | 12:47 |
| T02 | P0 | **Mail z linkiem do repo do 14:00.** Do: katarzyna.kowalska@best.pw.edu.pl, DW: besthackingleague@best.pw.edu.pl. Temat: `[BHL][SW][Moai Software]` | – | gotowe | Kamila | 12:47 | 13:05 |
| T03 | P0 | Szkielet repo: monorepo `app/` (front) + `server/` (API), `.gitignore`, skrypty `dev`, lint, działa „hello world” | T01 | gotowe | Kamila | 12:49 | 12:55 |
| T04 | P0 | Wspólny kontrakt danych: typy encji (Zasób, Zgłoszenie, Incydent, Ekipa), format zdarzeń sync, plik `shared/types.ts` + `docs/data-model.md` | T01 | gotowe | Zuzia | 12:50 | 12:52 |
| T05 | P0 | Design system: paleta wysokiego kontrastu (WCAG AAA), typografia, duże przyciski (min 56 px), ikony kategorii, tryb ciemny/oszczędny | T01 | gotowe | Zuzia | 12:54 | 13:01 |
| T06 | P1 | Dane seed scenariusza: dzielnica Warszawy, ~30 punktów (woda, agregaty, apteki, schrony, szpitale), ekipy, 20 zgłoszeń (w tym duplikaty i fałszywki) | T04 | gotowe | Kamila | 13:47 | 13:51 |

## Faza 1: Rdzeń offline-first (sob 14:00–20:00)

| ID | P | Zadanie | Zależy od | Status | Kto | Start | Koniec |
|---|---|---|---|---|---|---|---|
| T10 | P0 | PWA: manifest, service worker, cache app shell → aplikacja startuje bez sieci (test: tryb samolotowy + reload) | T03 | gotowe | Zuzia | 13:05 | 13:08 |
| T11 | P0 | Lokalna baza w przeglądarce (IndexedDB/Dexie): encje + kolejka wychodząca (outbox) | T03, T04 | gotowe | Łukasz | 13:05 | 13:45 |
| T12 | P0 | Serwer: SQLite + endpointy `POST /sync/push`, `GET /sync/pull?since=` (log zdarzeń, kursor) | T03, T04 | gotowe | Kamila | 12:57 | 13:00 |
| T13 | P0 | Klient sync: wysyłka outboxa, pobieranie delty, retry z backoffem, auto-sync po `online` | T11, T12 | gotowe | Łukasz | 13:54 | 14:10 |
| T14 | P0 | Rozwiązywanie konfliktów: zegar HLC + LWW per pole; dla pól krytycznych (status punktu, ilość) ekran „konflikt: wybierz/scal” | T13 | gotowe | Łukasz | 14:46 | 15:20 |
| T15 | P0 | Mapa zasobów (Leaflet): pinezki wg kategorii, status, „świeżość” danych (np. „sprawdzone 12 min temu”) | T03, T05 | gotowe | Kamila | 13:05 | 13:12 |
| T16 | P1 | Kafelki mapy offline: pre-cache obszaru demo + atrybucja OSM | T15, T10 | gotowe | Zuzia | 13:26 | 13:34 |
| T17 | P0 | Zgłoszenie obywatela w ≤3 dotknięciach: kategoria → lokalizacja (GPS/klik) → wyślij; działa offline, trafia do outboxa | T11, T05 | gotowe | Łukasz | 13:58 | 14:25 |
| T18 | P0 | Pasek stanu: online/offline, ile w kolejce, ostatni sync, **licznik przesłanych bajtów** | T13 | gotowe | Łukasz | 14:05 | 14:20 |
| T19 | P1 | Minimalizacja transferu: kompaktowy format (krótkie klucze/MessagePack + gzip), tylko delty; pokaż „X B zamiast Y KB” | T13 | gotowe | Łukasz | 15:10 | 15:45 |

## Faza 2: Sztab: weryfikacja i reakcja (sob 18:00–ndz 02:00)

| ID | P | Zadanie | Zależy od | Status | Kto | Start | Koniec |
|---|---|---|---|---|---|---|---|
| T20 | P0 | Algorytm deduplikacji: klastrowanie zgłoszeń po odległości + czasie + kategorii (+ podobieństwo tekstu) → Incydent | T04, T06 | gotowe | Kamila | 13:53 | 13:55 |
| T21 | P0 | Wskaźnik wiarygodności 0–100: liczba niezależnych źródeł, potwierdzenia wolontariuszy, reputacja zgłaszającego, spójność; flaga „podejrzane” | T20 | gotowe | Kamila | 13:57 | 14:00 |
| T22 | P0 | Dashboard sztabu: lista incydentów wg priorytetu (waga × wiarygodność × ludzie zagrożeni), mapa, filtr | T15, T20 | gotowe | Kamila | 14:01 | 14:04 |
| T23 | P0 | Dyspozycja: przypisanie ekipy, statusy `zgłoszone → zweryfikowane → w drodze → rozwiązane`, synchronizowane do wszystkich | T22, T13 | gotowe | Kamila | 14:51 | 14:55 |
| T24 | P1 | Informacja zwrotna dla obywatela: status jego zgłoszenia + „potwierdź/zaprzecz” zgłoszenia innych w pobliżu | T23 | gotowe | Łukasz | 14:57 | 15:25 |
| T25 | P1 | Wyjaśnialność: „dlaczego wiarygodne/podejrzane?”, rozpiska punktów przy incydencie | T21, T22 | do wzięcia | | | |

## Faza 3: Efekt WOW (sob 20:00–ndz 06:00, po działającym rdzeniu)

| ID | P | Zadanie | Zależy od | Status | Kto | Start | Koniec |
|---|---|---|---|---|---|---|---|
| T30a | P1 | **Kurier QR, transport**: paczka zdarzeń → kompresja → animowana seria kodów QR; skan kamerą na drugim telefonie → odtworzona paczka + licznik bajtów. Działa bez żadnej sieci | T04 | gotowe | Zuzia | 13:42 | 13:46 |
| T30b | P1 | Kurier QR, integracja: paczka z outboxa, scalenie odebranych zdarzeń z bazą lokalną (idempotentnie, z wykrywaniem konfliktów) | T30a, T11, T13 | gotowe | Zuzia | 14:39 | 14:43 |
| T30c | P1 | **Potwierdzenie doręczenia QR**: odbiorca pokazuje kod zwrotny, telefon kuriera oznacza zgłoszenia jako „dostarczone do sztabu” (pętla zwrotna bez sieci) | T30a | gotowe | Zuzia | 13:46 | 13:49 |
| T31 | P1 | **Tryb SMS**: zgłoszenie zakodowane w ≤160 znakach (`sms:` link) + parser po stronie sztabu (wklej/odbierz SMS → zgłoszenie) | T17, T04 | do wzięcia | | | |
| T32 | P1 | **Symulator przetrwania obiektu**: zapasy (paliwo, woda, prąd), zużycie, suwaki „co jeśli”, wykres i godzina wyczerpania, rekomendacje racjonowania | T05 | do wzięcia | | | |
| T33 | P2 | Trasy ekip z omijaniem zablokowanych ulic (graf, Dijkstra/A*, zgłoszenie „zalana ulica” wyłącza krawędź) | T23 | do wzięcia | | | |
| T34 | P2 | Tryb oszczędzania energii: ciemny ekran, rzadszy sync, brak animacji, GPS na żądanie; wskaźnik baterii (Battery API) | T13, T05 | do wzięcia | | | |
| T35 | P2 | Dane przez dźwięk (modem audio, np. ggwave): przesłanie zgłoszenia głośnikiem do mikrofonu albo przez krótkofalówkę PMR | T31 | zablokowane | | | |
| T36 | P2 | Priorytetyzacja kolejki: przy słabym łączu najpierw SOS/medyczne, potem reszta | T13 | do wzięcia | | | |
| T37 | P1 | **Jestem bezpieczny**: jedno dotknięcie, ile osób i gdzie; idzie każdą drogą (sieć, kurier), sztab widzi, ile osób się odezwało | T13, T30b | gotowe | Zuzia | 15:00 | 15:03 |
| T38 | P1 | **Mapa ciszy**: kwadraty ok. 150 m, z których od dawna nikt nic nie wysłał; dla sztabu znak, gdzie może nie być zasięgu i trzeba wysłać kuriera | T37, T22 | gotowe | Zuzia | 15:03 | 15:07 |

## Faza 6: Odnalezieni, siatka telefonów offline (sob 20:00–)

Nowy pomysł zamiast Oddechu. Każdy telefon z aplikacją nadaje po Bluetooth krótki identyfikator, który zmienia się co 15 min (HMAC z sekretu, obcy nie wiedzą, kto to). Telefony w pobliżu zapisują „widziałem” z GPS i przekazują wpisy dalej „drabiną łączności”: telefon ↔ telefon przez Bluetooth i Wi-Fi peer-to-peer (Multipeer), czysty Bluetooth GATT przy wyłączonym Wi-Fi, anonimowa skrzynka online, gdy ktoś złapie internet, i kod QR jako ostatnia deska. Ślad trafia do rodziny, która zna sekret z kodu QR. Na każdej drodze płyną tylko hashe (rada mentorów), a każdy telefon ma swoją bazę. Natywna apka iOS budowana w GitHub Actions (nie mamy Maca) i wgrywana przez Sideloadly. Skalę pokazuje webowy symulator siatki. Specyfikacja protokołu: `docs/protokol.md`. Priorytety: P0 to demo A → B → C, P1 i P2 to kolejne szczeble drabiny.

T70, T71 i T72 mogą iść równolegle. Każde zadanie rusza tylko swoje pliki.

| ID | P | Zadanie | Zależy od | Status | Kto | Start | Koniec |
|---|---|---|---|---|---|---|---|
| T70 | P0 | Szkielet iOS: `ios/project.yml` (XcodeGen), `OdnalezieniApp.swift`, `ContentView.swift`, workflow `.github/workflows/ios-build.yml` budujący `Odnalezieni-unsigned.ipa`. Człowiek potwierdza instalację przez Sideloadly (max 45 min, potem decyzja o planie B) | – | do wzięcia | | | |
| T71 | P0 | Czyszczenie repo: usunąć stary `server/`, `render.yaml`, `keep-awake.yml`, stare `docs/`, stary kod w `app/src/`; pusty szkielet symulatora, który się buduje (offline mapa Pragi zostaje) | – | gotowe | Zuzia | 19:18 | 19:22 |
| T72 | P0 | `shared/`: usunąć stare moduły, napisać protokół, krypto (HMAC, UUID beaconu, id wpisu, tokeny ratownika) i ramkowanie BLE z testami i wektorami dla Swifta; `docs/protokol.md` | – | gotowe | Zuzia | 19:18 | 19:25 |
| T73 | P0 | iOS: `Core/Models.swift`, `Core/CryptoEngine.swift`, `Core/SightingStore.swift` (+ `Resources/vectors.json`); zgodność z wektorami z T72 | T70, T72 | zablokowane | | | |
| T74 | P0 | iOS: `Mesh/BeaconManager.swift` (nadawanie UUID `0DA1…`, skan, RSSI → odległość) i `Mesh/LocationManager.swift` | T70, T73 | zablokowane | | | |
| T75 | P0 | iOS: `Mesh/MeshSyncManager.swift`: wymiana wpisów przez Multipeer (Bluetooth i Wi-Fi peer-to-peer), `digest` → `batch` → `done`, podbijanie `hops` | T70, T73 | zablokowane | | | |
| T75b | P1 | iOS: `Mesh/GattSyncManager.swift` i `Mesh/Framing.swift`: ta sama wymiana przez czysty BLE GATT (działa przy wyłączonym Wi-Fi), ramkowanie zgodne z `shared/src/framing.ts` | T75, T72 | zablokowane | | | |
| T76 | P0 | iOS: `Core/MeshCoordinator.swift` i `Views/DiagnosticsView.swift` (żywe logi, liczniki, tryb demo 30 s, test wektorów) | T73, T74, T75 | zablokowane | | | |
| T77 | P0 | iOS: `Views/StatusView.swift`, `Views/FollowedView.swift`, `Views/QRCodeViews.swift` (mój QR, dodaj bliskiego, token ratownika) | T76 | zablokowane | | | |
| T78 | P0 | iOS: `Views/SightingMapView.swift` (MapKit) oraz toasty i wibracje trybu demo w `ContentView.swift` | T76 | zablokowane | | | |
| T79 | P0 | Silnik symulatora `app/src/sim/engine.ts`, `scenarios.ts`, test: 50–200 osób, BLE, przekazywanie dalej, czas dotarcia do rodziny | T71, T72 | do wzięcia | | | |
| T80 | P0 | Interfejs symulatora: `App.tsx`, `components/SimMap.tsx`, `components/ControlPanel.tsx`, `styles.css`; deploy na GitHub Pages | T79 | zablokowane | | | |
| T81 | P0 | Test A → B → C na 3 iPhone’ach w trybie samolotowym (bez internetu) i poprawki | T77, T78 | zablokowane | | | |
| T82 | P0 | Nowe `README.md`: opis, architektura, technologie i licencje, link do symulatora, instalacja przez Sideloadly | T78, T80 | zablokowane | | | |
| T83 | P0 | `docs/prezentacja-notatki.md`: slajdy problem i rozwiązanie, scenka na 5 min co do minuty, odpowiedzi na pytania jury | T81, T82 | zablokowane | | | |
| T84 | P1 | Skrzynka śladów online: nowy `server/` (Fastify + SQLite, `POST /sightings`, `POST /lookup`, tylko hashe), `render.yaml`, w iOS `Core/OnlineBox.swift` | T72, T73 | zablokowane | | | |
| T86 | P2 | Przekazanie śladów kodem QR telefon → telefon (`Views/BatchQRView.swift`) | T77 | zablokowane | | | |
| T85 | P2 | Bonus: szyfrowanie pozycji kluczem publicznym (Curve25519), pośrednicy nie widzą współrzędnych | T81 | zablokowane | | | |

## Faza 5: Oddech, nowy kierunek (sob 16:40–)

Po rozmowie z mentorem zawężamy projekt do jednej grupy: osoby, które w domu oddychają albo żyją dzięki sprzętowi na prąd (koncentrator tlenu, respirator, ssak, pompa). W blackoucie liczy się dla nich czas baterii. Aplikacja liczy, komu pierwszemu skończy się bateria, wysyła do niego konkretnego ratownika i pokazuje pacjentowi, kto i kiedy przyjedzie. Zgłoszenia, wiarygodność i kurier zostają jako dodatek pod „Inne zgłoszenia”.

| ID | P | Zadanie | Zależy od | Status | Kto | Start | Koniec |
|---|---|---|---|---|---|---|---|
| T60 | P0 | Model danych: `Patient` (profil sprzętu + stan na żywo), `Visit` (wizyta ratownika), `Outage` (obszar blackoutu); liczenie minut do końca baterii i „zdąży czy nie” w `shared/patients/` z testami | – | gotowe | Zuzia | 16:36 | 16:39 |
| T61 | P0 | Ekran pacjenta lub opiekuna `#pacjent`: profil sprzętu w 3 krokach, duży przycisk „Prąd zgasł”, odliczanie baterii, odczyt % baterii, „Pilne” z linkiem do 112, „Prąd wrócił” | T60 | gotowe | Zuzia | 16:39 | 16:43 |
| T62 | P0 | Status pomocy u pacjenta: „szukamy ratownika” → „ratownik X jedzie, będzie ok. 18:05, wiezie baterię” → „na miejscu” → „pomoc udzielona” | T61 | gotowe | Zuzia | 16:43 | 16:43 |
| T63 | P0 | Sztab `#sztab`: kolejka osób według minut do końca baterii (pilne pierwsze), szacunek dla tych, którzy się nie odezwali, a są w obszarze blackoutu; ekipa z czasem dojazdu i „zdąży / nie zdąży”, co zabrać, najbliższy punkt z prądem, przycisk „Wyślij”; mapa pacjentów. Stary dashboard incydentów pod `#incydenty` | T60 | anulowane (zmiana pomysłu) | | | |
| T64 | P0 | Ekran ratownika `#ratownik`: wybór ekipy, lista wizyt, adres i wskazówki (piętro, domofon), co zabrać, przyciski „Jadę”, „Na miejscu”, „Pomoc udzielona” z wynikiem (podłączony prąd, nowa bateria lub butla, transport do szpitala) | T60 | anulowane (zmiana pomysłu) | | | |
| T65 | P0 | Scenariusz demo: blackout na Pradze od 1,5 h, 12 osób na sprzęcie (różne baterie, kilka bez kontaktu, jedna pilna, jeden ratownik w drodze), ekipy z bateriami, butlami i agregatem; `docs/scenario.md` | T60 | gotowe | Zuzia | 16:44 | 16:46 |
| T66 | P0 | Strona główna: nazwa Oddech, trzy wejścia (pacjent, ratownik, sztab), stare funkcje pod „Inne zgłoszenia” | T61 | anulowane (zmiana pomysłu) | | | |
| T67 | P0 | README i `docs/problem.md` pod nowy kierunek: prawdziwe przypadki, liczby, czym różnimy się od emPOWER (USA) i rejestrów u dostawców prądu | T60 | anulowane (zmiana pomysłu) | | | |
| T68 | P0 | Dokument Word z opisem aplikacji dla mentorów i jury (`docs/oddech-opis.docx`) | – | anulowane (zmiana pomysłu) | Zuzia | 17:23 | |

## Faza 4: Jakość, wdrożenie, prezentacja (ndz 00:00–11:45)

| ID | P | Zadanie | Zależy od | Status | Kto | Start | Koniec |
|---|---|---|---|---|---|---|---|
| T40 | P0 | Deploy frontendu (Vercel/Netlify/GitHub Pages), HTTPS (wymagany przez PWA i kamerę) | T10 | gotowe | Zuzia | 13:54 | 14:38 |
| T41 | P0 | Deploy serwera (Render/Fly.io/Railway, darmowo). Uwaga: darmowy Render usypia, więc obudź przed jury | T12 | gotowe | Kamila | 13:27 | 13:45 |
| T42a | P0 | Przycisk „Reset demo” + wgrywanie scenariusza na serwerze; `dbId` w `/sync/pull`, żeby telefony po resecie albo uśpieniu Rendera nie zostały ze starym kursorem | T06 | gotowe | Kamila | 14:32 | 14:48 |
| T42b | P1 | Scenariusz demo ze statusami dyspozycji z T23 (np. jedna ekipa już w drodze) | T42a, T23 | do wzięcia | | | |
| T43 | P0 | Testy odporności: offline → zmiany na 2 urządzeniach → online → konflikt; serwer wyłączony; reload offline. Spisać wyniki | T14, T23 | gotowe | Łukasz | 15:05 | 15:20 |
| T44 | P1 | Testy automatyczne kluczowej logiki (dedup, wiarygodność, merge konfliktów) | T14, T21 | do wzięcia | | | |
| T45 | P1 | Przegląd UX: kontrast, liczba kliknięć na ścieżce krytycznej, test „bez instrukcji” na kimś obcym | T17, T22 | do wzięcia | | | |
| T46 | P0 | **README / dokumentacja**: problem, rozwiązanie, technologie (wymóg!), architektura, jak uruchomić, link do demo, decyzje i ograniczenia | T03 | gotowe | Łukasz | 15:01 | 15:35 |
| T47 | P1 | Diagram architektury + diagram przepływu sync (do README i slajdów) | T13 | do wzięcia | | | |
| T48 | P0 | Prezentacja (PDF + PPTX): problem → demo → innowacje → odporność → wdrożenie. Max 8–10 slajdów, na 5 min | T01 | do wzięcia | | | |
| T49 | P0 | Nagranie wideo demo (1:30–2:00) jako plan B, gdyby demo na żywo padło | T43 | do wzięcia | | | |
| T50 | P0 | Próba prezentacji ×3 ze stoperem + lista 10 pytań jury z odpowiedziami | T48 | zablokowane | | | |
| T51 | P0 | Przegląd kodu na głos: każde z nas umie wyjaśnić każdy moduł (jury robi rozmowy techniczne, §3.2b) | T43 | do wzięcia | | | |
| T52 | P0 | **Mail z prezentacją do 11:45.** Do: katarzyna.kowalska@best.pw.edu.pl, temat `[BHL][SW][Nazwa drużyny]` | T48 | zablokowane | | | |
| T53 | P0 | Code freeze 11:30: ostatni push, tag `v1.0-final`, sprawdzenie, że deploy = `main` | T46 | do wzięcia | | | |
