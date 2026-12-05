# Cyfrowa Tarcza · Moai Software

Offline-first system koordynacji kryzysowej: zgłoszenia, zasoby i dyspozycja ekip działają także bez internetu (sync z serwerem, SMS, kody QR).

Projekt na 12. BEST Hacking League 2026, kategoria Software.
Drużyna: Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny.

> Pełna dokumentacja powstaje w ramach T46. Poniżej na razie tylko uruchomienie.

## Struktura repo

| Katalog | Co zawiera |
|---|---|
| `app/` | Front: React + Vite + TypeScript (docelowo PWA) |
| `server/` | API: Node + Fastify + TypeScript |
| `shared/` | Wspólne typy dla frontu i serwera (`shared/types.ts`) |

## Uruchomienie lokalne

Wymagany Node.js 20+.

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
