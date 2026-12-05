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
| `GET` | `/state` | aktualny stan encji po LWW per pole (podgląd, reset demo) |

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

Darmowy Render usypia serwer po ok. 15 min bez ruchu, a pierwsze zapytanie budzi go przez ok. minutę. Przy restarcie baza startuje pusta, więc przed pokazem trzeba go obudzić i wgrać dane demo.
