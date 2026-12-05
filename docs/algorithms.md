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

## Wiarygodność i priorytet (T21)

Kod: [`shared/incidents/credibility.ts`](../shared/incidents/credibility.ts). Wynik nie jest zapisywany ani synchronizowany, tylko liczony na bieżąco ze zgłoszeń i głosów, więc na każdym urządzeniu jest taki sam.

### Wiarygodność 0–100

Suma punktów, obcięta do 0–100. Każda linia trafia do rozpiski, którą widzi sztab.

| Składnik | Punkty |
|---|---|
| Zgłoszenie od mieszkańca (punkt wyjścia) | +40 |
| Każde kolejne niezależne źródło (inny telefon) | +15, razem maks. +45 |
| Potwierdzenie wolontariusza z miejsca (≤ 300 m) / z daleka | +12 / +6, razem maks. +36 |
| Zaprzeczenie z miejsca / z daleka | −15 / −8 |
| Ten sam telefon zgłasza to samo kolejny raz | −5 za każde powtórzenie |
| ≥ 30 poszkodowanych, jedno źródło, brak potwierdzeń | −10 |
| Nadawca ma zaprzeczone zgłoszenie w innym incydencie | −10 |

- Liczy się ostatni głos każdej osoby. Głos zgłaszającego na własne zgłoszenie jest pomijany.
- **Podejrzane**, gdy wiarygodność < 35 albo zaprzeczeń jest więcej niż potwierdzeń.

### Priorytet

```
priorytet = wiarygodność/100 × (20 × waga kategorii + 15 × min(osoby, 50)/50 + 10 jeśli są osoby narażone)
```

Waga kategorii: życie 4, zdrowie 3, infrastruktura 2, informacja 1. Waga dominuje, więc zagrożenie życia jednej osoby jest wyżej niż brak wody w całym bloku. Fałszywy alarm z wiarygodnością 0 spada na koniec listy.

### Wynik na danych scenariusza

| Incydent | Wiarygodność | Priorytet |
|---|---|---|
| B: tlen bez prądu, Stalowa | 94 | 85 |
| A: brak wody, Ząbkowska | 100 | 79 |
| E: brak prądu, pl. Hallera | 70 | 46 |
| H: ludzie w windzie | 40 | 32 |
| D: drzewo na Targowej | 67 | 27 |
| C: „pożar” przy ZOO | 0, podejrzane | 0 |
| J: „wybuch gazu” | 0, podejrzane | 0 |

## Dyspozycja (T23)

Kod: [`shared/incidents/dispatch.ts`](../shared/incidents/dispatch.ts).

```
zgłoszone ──▶ potwierdzone ──▶ ekipa w drodze ──▶ rozwiązane
    └──────────────┴──▶ odrzucone (fałszywy alarm)
```

Rozwiązany albo odrzucony incydent można otworzyć ponownie. Przy wysłaniu ekipa dostaje status „zajęta”, a przy zamknięciu incydentu wraca do „wolna”.

**Dobór ekipy:** sztab widzi trzy propozycje spośród wolnych ekip. Najpierw te, których rodzaj pasuje do kategorii (pomoc medyczna → ratownicy, pożar, zalanie i uwięzieni → straż, woda, prąd i drogi → logistyka, inne → wolontariusze), a w każdej grupie od najbliższej. Decyzję i tak podejmuje człowiek.

Status i ekipa to zwykłe zdarzenia `update` incydentu, więc trafiają do wszystkich przez sync albo kuriera QR. Dwie równoległe decyzje o tym samym incydencie to konflikt pola krytycznego (T14).
