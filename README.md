# Cyfrowa Tarcza · Moai Software

**Zgłoszenie mieszkańca dociera do sztabu także bez internetu, a mieszkaniec wie, że dotarło.** Offline-first system koordynacji kryzysowej: mapa zasobów, zgłoszenia, weryfikacja i dyspozycja ekip działają przy słabym łączu, bez sieci komórkowej i bez serwera.

- **Demo online:** https://moai-pl.github.io/bhlmoaisoftware2026/ (serwer: https://cyfrowa-tarcza-api.onrender.com/health)
- 12. BEST Hacking League 2026, kategoria Software, zadanie „Cyfrowa Tarcza: Systemy Odporne na Kryzys”
- Drużyna: Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny

## Problem

Gdy w kryzysie padają prąd i sieć komórkowa, informacja płynie tylko od państwa do ludzi. Mieszkaniec nie ma jak przekazać, czego potrzebuje, a sztab nie wie, gdzie jest najgorzej. Podczas powodzi w Kotlinie Kłodzkiej (2024) nie działała około połowa stacji bazowych, a ludzie szukali zasięgu i bliskich przez grupy na Facebooku. Zasięg nie znika wszędzie, tylko punktowo: są „wyspy” bez sieci, a kawałek dalej sieć działa.

Źródła i porównanie z Alertem RCB, 112, grupami w mediach społecznościowych i aplikacjami mesh: [docs/problem.md](docs/problem.md).

## Rozwiązanie

Jedna aplikacja w przeglądarce (PWA), instalowana jak zwykła aplikacja. Po pierwszym wejściu działa bez sieci, razem z mapą dzielnicy zapisaną w telefonie.

| Kto | Ekran | Co może zrobić |
|---|---|---|
| Mieszkaniec | mapa (`#`), **Zgłoś** (`#zglos`), **Jestem bezpieczny** (`#bezpieczny`), **Moje zgłoszenia** (`#moje`) | zobaczyć, gdzie jest woda, prąd, leki i schronienie i jak świeża jest ta informacja; zgłosić problem w 3 dotknięciach; jednym dotknięciem dać znać, że jest bezpieczny (sztab widzi, ile osób się odezwało); śledzić status („Pomoc w drodze”); potwierdzić albo zaprzeczyć zgłoszeniom w pobliżu |
| Wolontariusz | karta punktu na mapie, **Kurier QR** (`#kurier`) | zaktualizować stan punktu na miejscu jednym dotknięciem („agregat: 40% paliwa”); przenieść zgłoszenia między telefonami kodami QR, bez żadnej sieci |
| Sztab | **Sztab** (`#sztab`) | zobaczyć incydenty po deduplikacji, posortowane według priorytetu, z wiarygodnością 0–100 i rozpiską „dlaczego”; wysłać ekipę i zmieniać status |

Nad każdym ekranem jest pasek łączności: stan sieci (ikona, tekst i kolor), liczba zmian w kolejce, czas ostatniej synchronizacji i licznik przesłanych bajtów.

## Drabina łączności

Gdy pada internet, system schodzi szczebel niżej, ale nie przestaje działać.

```mermaid
flowchart TD
    A[Zmiana w telefonie<br/>zgłoszenie, stan punktu, decyzja sztabu] --> DB[(IndexedDB w telefonie<br/>+ kolejka wychodząca)]
    DB -->|jest internet| S1[1. Sync z serwerem<br/>tylko delty od kursora]
    DB -->|brak danych, jest GSM| S3[3. SMS do sztabu<br/>planowany]
    DB -->|zero sieci| S4[4. Kurier QR<br/>telefon → telefon]
    S4 -->|kurier łapie zasięg albo dociera do sztabu| S1
    S1 --> HQ[Sztab: deduplikacja,<br/>wiarygodność, dyspozycja]
    HQ -->|status wraca tą samą drogą| A
```

| Szczebel | Jak działa | Stan |
|---|---|---|
| 1. Internet | push kolejki, potem pull zmian od kursora; auto-sync po powrocie sieci; backoff 2 s → 60 s | gotowe |
| 2. Słabe łącze | sync w formacie MessagePack + deflate zamiast JSON: scenariusz demo 27 KB → 4,7 KB, jedno zgłoszenie 415 B → 255 B | gotowe; kolejność „najpierw SOS” planowana (T36) |
| 3. SMS | jedno zgłoszenie w ≤ 160 znakach, parser w sztabie | planowany (T31), opis ≤ 100 znaków już wymuszony w formularzu |
| 4. Kurier QR | paczka zmian jako seria kodów QR, skan kamerą drugiego telefonu, potwierdzenie doręczenia kodem zwrotnym | gotowe |

## Architektura

```mermaid
flowchart LR
    subgraph Telefon["Telefon (PWA, działa offline)"]
        UI[React: mapa, zgłoszenie,<br/>sztab, kurier] --> L[db/local.ts<br/>zapis + HLC]
        L --> IDB[(IndexedDB / Dexie<br/>encje, outbox, konflikty)]
        IDB --> SYNC[sync/autoSync.ts<br/>push + pull, backoff]
        SW[Service worker<br/>aplikacja + mapa w cache]
    end
    SYNC <-->|HTTPS, JSON| API[Fastify<br/>/sync/push, /sync/pull]
    API --> SQL[(SQLite<br/>dziennik zdarzeń)]
    IDB <-->|kody QR| IDB2[(drugi telefon)]
```

- **Źródłem prawdy na urządzeniu jest IndexedDB.** UI czyta tylko lokalną bazę, nigdy wprost z serwera, więc brak sieci niczego nie blokuje.
- **Każda zmiana to zdarzenie** (`SyncEvent`) z identyfikatorem UUID i znacznikiem **Hybrid Logical Clock**. Zdarzenia są idempotentne: ta sama paczka przyniesiona kurierem i przysłana internetem zostanie zastosowana raz.
- **Serwer to dziennik zdarzeń** z rosnącym numerem `seq`. Telefon pamięta kursor i pobiera tylko nowsze zdarzenia.
- **Konflikty:** zwykłe pola rozstrzyga LWW (wygrywa nowszy znacznik HLC, osobno dla każdego pola). Gdy dwie osoby niezależnie zmienią **pole krytyczne** (stan i zapas punktu, status i ekipa incydentu), aplikacja pokazuje ekran **„Dwie wersje, wybierz właściwą”**. Wybór idzie do wszystkich jako zwykła zmiana.
- **Serwer może zniknąć** (darmowy hosting kasuje bazę przy uśpieniu): telefony poznają nową bazę po `dbId` i same odsyłają, co wiedzą.
- **Wiarygodność i priorytet nie są synchronizowane**, każde urządzenie liczy je samo z tych samych danych, więc nie mogą się rozjechać.

Szczegóły: model danych, protokół i reguły scalania w [docs/data-model.md](docs/data-model.md).

## Algorytmy

Pełne wzory, uzasadnienie i wyniki na danych scenariusza: [docs/algorithms.md](docs/algorithms.md).

- **Deduplikacja:** ta sama kategoria, ≤ 30 min, ≤ 150 m (albo ≤ 300 m przy podobnym opisie, Jaccard na słowach ≥ 0,3), łączenie w grupy przez union-find. Na danych demo: 20 zgłoszeń → 10 incydentów.
- **Wiarygodność 0–100:** start +40, każde kolejne niezależne źródło +15, potwierdzenie z miejsca +12, zaprzeczenie z miejsca −15, powtórki z tego samego telefonu −5, nadawca z zaprzeczonym zgłoszeniem −10. Zawsze z rozpiską punktów.
- **Priorytet:** `wiarygodność/100 × (20 × waga kategorii + 15 × min(osoby, 50)/50 + 10, jeśli są osoby narażone)`, waga: życie 4, zdrowie 3, infrastruktura 2, informacja 1.
- **Scalanie:** LWW per pole po HLC; konflikt pola krytycznego, gdy lokalny znacznik jest nowszy niż ten, który widział autor zmiany, a wartości się różnią.

## Technologie i biblioteki

Wszystkie zależności to otwarte biblioteki na licencjach pozwalających na użycie w tym projekcie.

| Biblioteka | Do czego | Licencja |
|---|---|---|
| [React](https://react.dev) 19 | interfejs | MIT |
| [Vite](https://vite.dev) 8, `@vitejs/plugin-react`, `@vitejs/plugin-basic-ssl` | budowanie frontu, HTTPS w planie B | MIT |
| [vite-plugin-pwa](https://vite-pwa-org.netlify.app) + Workbox | service worker, działanie offline | MIT |
| [Dexie](https://dexie.org) + `dexie-react-hooks` | IndexedDB, odświeżanie widoków po zmianach | Apache-2.0 |
| [Leaflet](https://leafletjs.com) | mapa | BSD-2-Clause |
| [PMTiles](https://docs.protomaps.com/pmtiles/) + [protomaps-leaflet](https://github.com/protomaps/protomaps-leaflet) | mapa wektorowa z jednego pliku, offline | BSD-3-Clause |
| [Lucide](https://lucide.dev) (`lucide`, `lucide-react`) | ikony | ISC |
| [qrcode](https://github.com/soldair/node-qrcode) | generowanie kodów QR | MIT |
| [jsQR](https://github.com/cozmo/jsQR) | odczyt kodów QR z kamery | Apache-2.0 |
| [@msgpack/msgpack](https://github.com/msgpack/msgpack-javascript) | kompaktowy format paczek (sync i kurier QR) | ISC |
| [fflate](https://github.com/101arrowz/fflate) | kompresja paczek (sync i kurier QR) | MIT |
| [Fastify](https://fastify.dev) + `@fastify/cors` | API serwera | MIT |
| `node:sqlite` (wbudowany w Node.js 22) | baza serwera | Node.js: MIT, SQLite: domena publiczna |
| [tsx](https://tsx.is) | uruchamianie TypeScriptu i testów | MIT |
| [TypeScript](https://www.typescriptlang.org) | typy w całym repo | Apache-2.0 |
| [ESLint](https://eslint.org), typescript-eslint, eslint-plugin-react-hooks, concurrently | jakość kodu, skrypty | MIT |

**Dane mapy:** © [współtwórcy OpenStreetMap](https://www.openstreetmap.org/copyright), licencja ODbL; schemat i style: [Protomaps Basemap](https://github.com/protomaps/basemaps) (BSD-3-Clause). Atrybucja jest widoczna w rogu mapy. Nie korzystamy z kafelków `tile.openstreetmap.org`, bo ich zasady nie pozwalają na użycie offline. Jak przygotowaliśmy plik mapy: [docs/offline-map.md](docs/offline-map.md).

**Hosting:** front na GitHub Pages, serwer na Render (plan darmowy).

## Uruchomienie lokalne

Wymagany Node.js 22.13+ (serwer używa wbudowanego `node:sqlite`).

```bash
git clone https://github.com/MoAI-PL/bhlmoaisoftware2026
cd bhlmoaisoftware2026
npm install
npm run dev
```

Front: http://localhost:5173, serwer: http://localhost:3000/health. Z telefonu w tej samej sieci: `http://IP-laptopa:5173`.

| Komenda | Działanie |
|---|---|
| `npm run dev` | front + serwer jednocześnie |
| `npm run build` | build frontu do `app/dist` |
| `npm test` | testy automatyczne (sync serwera, HLC, scalanie i konflikty, deduplikacja, wiarygodność, dyspozycja, kurier QR) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript w całym repo |
| `npm run check:contrast` | kontrast kolorów design systemu (WCAG AAA) |
| `npm run demo:lan` | plan B: front (HTTPS) i serwer z laptopa dla telefonów w tej samej sieci |

## Jak przetestować offline (dla jury)

Najprościej na wersji online, w Chrome na komputerze albo telefonie.

1. **Start bez sieci.** Otwórz https://moai-pl.github.io/bhlmoaisoftware2026/ i poczekaj, aż załaduje się mapa. Włącz tryb samolotowy (albo DevTools → Network → Offline) i przeładuj stronę. Aplikacja i mapa działają z pamięci telefonu, a pasek na górze mówi „Brak sieci. Pracujesz offline”.
2. **Zgłoszenie offline.** Kliknij **Zgłoś**, wybierz kategorię, dotknij mapy, kliknij **Wyślij zgłoszenie**. Zobaczysz „Zapisane w telefonie. Wyślemy, gdy wróci zasięg.”, a w pasku „Czeka na wysłanie: 1”.
3. **Powrót sieci.** Wyłącz tryb samolotowy. Pasek pokaże wysyłkę i licznik bajtów, a ekran zgłoszenia zmieni się na „Wysłane do sztabu”.
4. **Sztab.** Otwórz `#sztab` w drugim oknie (najlepiej incognito, które ma osobną bazę). Zgłoszenie jest na liście incydentów. Wyślij ekipę, a w pierwszym oknie, w **Moje zgłoszenia**, status zmieni się na „Pomoc w drodze”.
5. **Konflikt.** W obu oknach włącz Offline i w karcie tego samego punktu na mapie („Jestem na miejscu: zaktualizuj”) ustaw różny zapas. Wyłącz Offline. Pojawi się ekran „Dwie wersje, wybierz właściwą”, rozstrzygnięcie jednym kliknięciem.
6. **Zero sieci.** **Kurier QR** na jednym telefonie pokazuje kody, drugi je skanuje kamerą i dostaje zgłoszenia bez żadnej sieci.

Jeśli serwer na Render śpi, pierwsze połączenie trwa do minuty, a w tym czasie aplikacja pracuje offline. Przed pokazem w `#sztab` można kliknąć **Reset demo**, żeby wgrać scenariusz od nowa ([docs/scenario.md](docs/scenario.md)).

Test samego service workera lokalnie (nie działa w `npm run dev`): `npm run build`, potem `npm run preview -w app` i http://localhost:4173.

## Odporność w skrócie

- **Offline:** aplikacja, mapa i dane w telefonie; każda zmiana trafia najpierw do lokalnej bazy i kolejki.
- **Niestabilne łącze:** tylko delty od kursora, paczki po 100 zdarzeń, kursor zapisywany dopiero po zastosowaniu zdarzeń (przerwany transfer niczego nie gubi), ponawianie z rosnącym odstępem i losowym rozrzutem.
- **Minimalizacja transferu:** sync w formacie MessagePack + deflate (ok. 6 razy mniej niż JSON na pełnym stanie), tylko delty od kursora, zdarzenia `update` niosą tylko zmienione pola; pasek pokazuje prawdziwe bajty i ile zajęłoby to w JSON.
- **Synchronizacja i konflikty:** HLC + LWW per pole, ręczne rozstrzyganie pól krytycznych, idempotentne zdarzenia.
- **Awaria serwera:** dane żyją w telefonach i wracają na serwer same po jego restarcie.
- **Energia:** sync tylko co 15 s i po zmianach, przy błędach coraz rzadziej; GPS tylko na żądanie, bez śledzenia w tle; design system ma ciemny motyw oszczędny na ekrany OLED (przełącznik w aplikacji: T34).

## Ograniczenia i plan wdrożenia

**Czego jeszcze nie ma:** kanał SMS; brak logowania i uprawnień (każdy może otworzyć widok sztabu); pseudonimowy `deviceId` zamiast kont, więc odporność na spam opiera się na wiarygodności i zaprzeczeniach, a nie na tożsamości; mapa offline obejmuje tylko obszar demo (Praga-Północ).

**Jak to wdrożyć w gminie:**
1. Gmina lub powiatowe centrum zarządzania kryzysowego uruchamia serwer i wgrywa swoje punkty (wodociągi, agregaty, apteki, szkoły jako schronienia), a mapę offline przygotowuje dla swojego obszaru jedną komendą.
2. Link do aplikacji idzie w Alercie RCB i na plakatach: mieszkaniec instaluje ją, zanim zniknie sieć.
3. Wolontariusze (OSP, harcerze, Caritas) dostają rolę kuriera i aktualizują punkty na miejscu.
4. Dalej: logowanie dla sztabu i wolontariuszy, bramka SMS u operatora, transport przez LoRa/Meshtastic jako kolejny szczebel drabiny, aplikacja natywna na Androida dla Bluetooth między telefonami.

## Dokumentacja

| Plik | Co zawiera |
|---|---|
| [docs/problem.md](docs/problem.md) | problem, źródła, porównanie z istniejącymi rozwiązaniami |
| [docs/data-model.md](docs/data-model.md) | encje, zdarzenia, HLC, scalanie i konflikty, API, formaty kompaktowe, prywatność |
| [docs/algorithms.md](docs/algorithms.md) | deduplikacja, wiarygodność, priorytet, dyspozycja |
| [docs/scenario.md](docs/scenario.md) | dane i przebieg scenariusza demo |
| [docs/design-system.md](docs/design-system.md) | kolory WCAG AAA, typografia, komponenty |
| [docs/offline-map.md](docs/offline-map.md) | mapa offline i licencje danych |
| [docs/resilience-tests.md](docs/resilience-tests.md) | wyniki testów odporności: offline, awaria serwera, konflikt, pełna ścieżka zgłoszenie → reakcja |
| [docs/deploy.md](docs/deploy.md) | wdrożenie (GitHub Pages, Render) i plan B bez internetu na sali |
| [TASKS.md](TASKS.md) | tablica zadań zespołu |

## Zespół

Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny · Moai Software
