# Scenariusz demo

Sobota, 17:00. Praga-Północ od trzech godzin jest bez prądu, sieć komórkowa przeciążona, internet działa tylko miejscami.

Dane: [`shared/seed/scenario.ts`](../shared/seed/scenario.ts). Czasy są liczone wstecz od chwili uruchomienia, więc „świeżość” punktów i okna deduplikacji wyglądają tak samo przy każdym pokazie.

- `seedScenario(now)` zwraca encje: 30 zasobów, 6 ekip, 20 zgłoszeń, 8 głosów, 7 meldunków „jestem bezpieczny”.
- Trzy meldunki z kwartału przy Strzeleckiej są sprzed ok. 3 h i od tego czasu stamtąd nic nie przyszło, więc sztab widzi tam jeden obszar na mapie ciszy.
- `seedEvents(now)` zwraca te same dane jako zdarzenia `create` dla `/sync/push` albo bazy lokalnej. Id zdarzeń są stałe, więc ponowne wgranie niczego nie dubluje.

## Zasoby (30)

| Kategoria | Ile | Na co zwrócić uwagę |
|---|---|---|
| Woda | 5 | Ząbkowska prawie pusta (15%), Wileńska bez zapasu |
| Agregat | 4 | **Dworzec Wileński, 40% paliwa**: na nim pokazujemy konflikt edycji |
| Ładowanie telefonów | 4 | jeden punkt bez danych od ponad 4 h |
| Apteka | 4 | Targowa zamknięta, dane sprzed 3 h (przygaszona pinezka) |
| Schronienie i ciepło | 4 | pojemność miejsc, hala na Szwedzkiej prawie pełna |
| Pomoc medyczna | 4 | **szpital polowy w Parku Praskim**: obiekt do symulatora przetrwania |
| Żywność | 5 | różne stany i świeżość |

## Zgłoszenia (20) i oczekiwany wynik deduplikacji

Deduplikacja łączy zgłoszenia tej samej kategorii w promieniu 150 m i oknie 30 min. Spodziewamy się **10 incydentów**:

| Grupa | Zgłoszenia | Co pokazuje |
|---|---|---|
| A: brak wody, Ząbkowska | 5 od różnych osób, 2 potwierdzenia | duplikaty → jeden wiarygodny incydent; osoby narażone; kanały SMS i QR |
| B: tlen bez prądu, Stalowa | 3 od różnych osób, 2 potwierdzenia | zagrożenie życia, najwyższy priorytet |
| C: „pożar” przy ZOO | 2 z **tego samego telefonu**, 1 zaprzeczenie | podejrzane: jedno źródło, zaprzeczone na miejscu |
| D: drzewo na Targowej | 2, 1 potwierdzenie | infrastruktura, blokuje dojazd |
| E: brak prądu, pl. Hallera | 3 | osoba na wózku w bloku z windą |
| F: brak wody, Kawęczyńska | 1 | 400 m od A, więc osobny incydent (granica promienia) |
| G: zalana piwnica | 1 | pojedyncze zgłoszenie |
| H: ludzie w windzie | 1 | świeże, pojedyncze |
| I: rozdają wodę | 1 | kategoria „inne”, niski priorytet |
| J: „wybuch gazu, 50 rannych” | 1 z telefonu z grupy C, 2 zaprzeczenia | **fałszywy alarm**: nadawca już podejrzany, zaprzeczony |

## Ekipy (6)

Dwa zespoły ratownictwa (jeden zajęty), JRG Praga, dwie ekipy logistyczne (woda, paliwo) i wolontariusze.
