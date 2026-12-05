# Cyfrowa Tarcza · Moai Software

Offline-first system koordynacji kryzysowej: zgłoszenia, zasoby i dyspozycja ekip działają także bez internetu (sync z serwerem, SMS, kody QR).

Projekt na 12. BEST Hacking League 2026, kategoria Software.
Drużyna: Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny.

> Pełna dokumentacja powstaje w ramach T46. Poniżej na razie tylko uruchomienie.

## Struktura repo

| Katalog | Co zawiera |
|---|---|
| `app/` | Front: React + Vite + TypeScript, PWA działająca offline |
| `server/` | API: Node + Fastify + TypeScript |
| `shared/` | Wspólne typy dla frontu i serwera (`shared/types.ts`) |

## Uruchomienie lokalne

Wymagany Node.js 22.13+ (serwer używa wbudowanego `node:sqlite`).

```bash
npm install
npm run dev
```

- Front: http://localhost:5173 (z telefonu w tej samej sieci: `http://IP-laptopa:5173`)
- Serwer: http://localhost:3000/health
- W trybie dev front woła serwer przez proxy `/api/*` → `localhost:3000/*`.

## Skrypty

| Komenda | Działanie |
|---|---|
| `npm run dev` | front + serwer jednocześnie |
| `npm run dev:app` / `npm run dev:server` | tylko jedna część |
| `npm run build` | build frontu do `app/dist` |
| `npm run demo:lan` | plan B: front (HTTPS, port 4443) i serwer z laptopa dla telefonów w tej samej sieci |
| `npm run start` | serwer bez trybu watch |
| `npm run lint` | ESLint dla całego repo |
| `npm run typecheck` | sprawdzenie typów TypeScript we wszystkich częściach |
| `npm run check:contrast` | kontrast kolorów design systemu (WCAG AAA) |
| `npm test` | testy automatyczne (na razie: endpointy sync serwera) |

## Test offline (PWA)

Service worker działa tylko w buildzie produkcyjnym, nie w `npm run dev`.

```bash
npm run build
npm run preview -w app
```

1. Otwórz http://localhost:4173 i poczekaj chwilę (service worker zapisuje aplikację w cache).
2. Wyłącz sieć (DevTools → Network → Offline albo tryb samolotowy w telefonie) lub zatrzymaj `preview`.
3. Przeładuj stronę: aplikacja startuje z pamięci telefonu.

Podgląd design systemu: dopisz `#design` do adresu, np. http://localhost:5173/#design.

## API serwera (sync)

Szczegóły protokołu: [docs/data-model.md](docs/data-model.md).

Jaki problem rozwiązujemy i czego brakuje obecnym rozwiązaniom: [docs/problem.md](docs/problem.md).

| Metoda | Ścieżka | Działanie |
|---|---|---|
| `GET` | `/health` | czy serwer żyje |
| `POST` | `/sync/push` | przyjmuje paczkę zdarzeń z outboxa; znane `id` są pomijane (idempotencja) |
| `GET` | `/sync/pull?since=<seq>&limit=<n>` | zdarzenia nowsze niż kursor, z `hasMore` do stronicowania |
| `GET` | `/state` | aktualny stan encji po LWW per pole (podgląd) |
| `POST` | `/demo/reset` | czyści bazę i wgrywa scenariusz demo (`shared/seed/scenario.ts`) |

Baza: SQLite przez wbudowany moduł `node:sqlite` (bez kompilacji natywnej). Plik domyślnie w `server/data/`, ścieżkę zmienia zmienna `DB_PATH`.

## Wdrożenie frontu (GitHub Pages)

Każdy push na `main` buduje i publikuje front przez GitHub Actions ([.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml)), więc wersja online to zawsze aktualny `main`.

- Adres: **https://moai-pl.github.io/bhlmoaisoftware2026/**
- Front łączy się z serwerem na Render (`VITE_API_URL` ustawione w workflow).
- Jednorazowo w repo: **Settings → Pages → Source: GitHub Actions**.

## Wdrożenie serwera (Render)

Konfiguracja jest w [render.yaml](render.yaml): darmowy plan, region Frankfurt, health check na `/health`.

1. Render → **New → Blueprint** → publiczny adres tego repo. Render sam odczyta `render.yaml`.
   Repo nie jest połączone z kontem GitHub na Render, więc po zmianach w serwerze trzeba kliknąć **Manual Deploy**.
2. Serwer działa pod adresem **https://cyfrowa-tarcza-api.onrender.com** (sprawdzenie: `/health`).
3. Front dostaje ten adres w zmiennej `VITE_API_URL` (przykład w `app/.env.example`).

Darmowy Render usypia serwer po ok. 15 min bez ruchu, a pierwsze zapytanie budzi go przez ok. minutę. Dysk nie jest trwały: każde uśpienie i każdy deploy kasuje bazę SQLite. Telefony poznają to po nowym `dbId` w odpowiedzi `/sync/pull` i same odsyłają serwerowi wszystko, co mają, więc dane wracają przy pierwszej synchronizacji.

**Przed pokazem:** w widoku sztabu (`#sztab`) kliknąć **Reset demo**. Serwer wgrywa scenariusz od nowa, a telefony same czyszczą swoje bazy i pobierają go.

**Budzik:** workflow [keep-awake.yml](.github/workflows/keep-awake.yml) co 5 min woła `/health`. Harmonogram GitHuba potrafi się spóźnić, więc 10 min przed pokazem ktoś i tak otwiera ręcznie https://cyfrowa-tarcza-api.onrender.com/health.

## Plan B: demo bez internetu na sali

Front i serwer z laptopa, telefony w hotspocie laptopa (albo laptop w hotspocie telefonu).

```bash
npm run demo:lan
```

1. Laptop pokaże adres `Network`, np. `https://172.20.10.2:4443`. Ten adres otwieramy na telefonach.
2. Certyfikat jest samopodpisany, więc przy pierwszym wejściu trzeba raz zaakceptować ostrzeżenie przeglądarki („Zaawansowane → Przejdź do strony”).
3. Front woła serwer przez `/api` z tego samego adresu, więc nie ma problemu mieszanej treści (HTTPS → HTTP) ani blokady adresów lokalnych.

Dlaczego HTTPS: kamera do kurierskich kodów QR i service worker działają tylko w bezpiecznym kontekście. Przy certyfikacie samopodpisanym Chrome może nie zarejestrować service workera, więc w planie B aplikacja działa, dopóki telefon widzi laptopa. Kurier QR nie potrzebuje serwera ani sieci, więc ta część demo działa w każdym scenariuszu.

**Przećwiczyć wcześniej**, nie na scenie: uruchomić `demo:lan`, wejść z obu telefonów, zaakceptować certyfikat, zrobić zgłoszenie i zobaczyć je w `#sztab` na drugim urządzeniu.

