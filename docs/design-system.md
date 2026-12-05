# Design system

Interfejs projektujemy dla osoby w stresie, na telefonie, często w słońcu albo w ciemności i z prawie rozładowaną baterią.

Podgląd wszystkich komponentów: `npm run dev`, potem `http://localhost:5173/#design`.

## Pliki

| Plik | Co zawiera |
|---|---|
| `shared/design/tokens.css` | Kolory (motyw jasny, ciemny, oszczędny), typografia, odstępy, rozmiary dotyku |
| `shared/design/base.css` | Komponenty: `.btn`, `.btn--sos`, `.btn--primary`, `.tile-grid`/`.tile`, `.badge--*`, `.conn-bar--*`, `.card`, `.notice` |
| `shared/design/labels.ts` | Polskie etykiety, ikony i warianty kolorów dla kategorii i stanów, gotowe komunikaty (`MESSAGES`) |
| `shared/design/contrast-check.mjs` | Sprawdza kontrast wszystkich par kolorów: `npm run check:contrast` |
| `app/src/components/Icon.tsx` | `<Icon name="flame" />`, czyli ikony lucide (tylko te z listy `ICON_NAMES`) |

## Zasady

1. **Kontrast AAA:** tekst ≥ 7:1 na swoim tle, obramowania i fokus ≥ 3:1. Po zmianie koloru uruchom `npm run check:contrast`.
2. **Duże cele dotyku:** każdy przycisk ma min. 56 px wysokości, a główny przycisk ZGŁOŚ 96 px.
3. **Jedna akcja główna na ekranie** (`.btn--sos` albo `.btn--primary`), reszta to zwykłe `.btn`.
4. **Kolor nigdy sam:** stan to zawsze ikona + tekst + kolor (np. plakietka „Nie działa” z ikoną ⊗ na czerwonym tle).
5. **Tekst bazowy 18 px**, czcionki systemowe (nic nie pobieramy z sieci).
6. **Komunikaty po ludzku:** korzystamy z `MESSAGES` („Zapisane w telefonie. Wyślemy, gdy wróci zasięg.”), nigdy „Network error”.
7. **Pasek łączności zawsze widoczny** na górze: stan sieci, kolejka, przesłane bajty.

## Motywy

Motyw ustawiamy atrybutami na `<html>`:

| Motyw | Atrybuty | Kiedy |
|---|---|---|
| Jasny | brak albo `data-theme="light"` | domyślny, czytelny w słońcu |
| Ciemny | `data-theme="dark"` | noc; czarne tło oszczędza baterię na ekranach OLED |
| Oszczędny | `data-theme="dark" data-power="saver"` | mało baterii: ciemny motyw i zero animacji (dodatkowo rzadszy sync i GPS na żądanie, T34) |

## Kolory grup wagi zgłoszeń

Kategoria zgłoszenia należy do grupy (`REPORT_SEVERITY` w `shared/types.ts`). Grupa daje kolor paska po lewej stronie kafelka lub karty (`data-severity="life"`):

| Grupa | Kategorie |
|---|---|
| Zagrożenie życia (czerwony) | pomoc medyczna, pożar, ktoś uwięziony |
| Zagrożenie zdrowia (pomarańczowy) | zalanie, brak wody |
| Infrastruktura (niebieski) | brak prądu, droga zablokowana |
| Informacja (szary) | inne |

## Licencje

Ikony: [Lucide](https://lucide.dev), licencja ISC.
