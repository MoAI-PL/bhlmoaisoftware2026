# Algorytmy sztabu

## Deduplikacja zgłoszeń (T20)

Kod: [`shared/incidents/dedup.ts`](../shared/incidents/dedup.ts).

Dwa zgłoszenia opisują to samo zdarzenie, gdy:

1. mają **tę samą kategorię**,
2. różnica czasu jest **≤ 30 min** (`DEDUP_WINDOW_MS`),
3. odległość jest **≤ 150 m** (`DEDUP_RADIUS_M`) albo **≤ 300 m przy podobnym opisie**.

Podobieństwo opisu to współczynnik Jaccarda na słowach:

```
J(A, B) = |wspólne słowa| / |wszystkie słowa|        próg: 0,3
```

Słowa porównujemy bez wielkości liter i polskich znaków, pomijamy słowa krótsze niż 3 litery. Drugi warunek odległości jest potrzebny, bo ludzie podają miejsce z dokładnością do bloku, a GPS w telefonie w budynku potrafi się mylić o 100–200 m.

**Łączenie w grupy.** Jeśli A pasuje do B, a B do C, wszystkie trzy trafiają do jednego incydentu (union-find). Dzięki temu wynik nie zależy od kolejności, w jakiej zgłoszenia dotarły, a każde urządzenie liczy ten sam podział. Zgłoszenia sortujemy po czasie, więc porównujemy tylko pary w oknie 30 min.

**Incydent** dostaje:
- środek geograficzny zgłoszeń jako położenie,
- id od najstarszego zgłoszenia (`inc-<id zgłoszenia>`), takie samo na każdym urządzeniu,
- status i ekipę z istniejącego incydentu, jeśli któreś zgłoszenie już do niego należało. Decyzje sztabu nie znikają, gdy dojdzie nowe zgłoszenie.

**Wynik na danych scenariusza:** 20 zgłoszeń → 10 incydentów (szczegóły w [scenario.md](scenario.md)).
