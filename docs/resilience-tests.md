# Testy odporności (T43)

Sobota 5.12, 15:05–15:15, wersja online z `main` (GitHub Pages + serwer na Render), Chrome.

Brak sieci symulowaliśmy w przeglądarce: `navigator.onLine = false`, zdarzenie `offline` i odrzucanie zapytań do serwera. Pliki aplikacji i mapy serwuje w tym czasie service worker z cache, tak jak w trybie samolotowym. Drugi telefon to zdarzenie wysłane prosto na `/sync/push` z innym `deviceId`, tak jak wysłałby je drugi telefon.

## Wyniki

| # | Scenariusz | Oczekiwane | Wynik |
|---|---|---|---|
| 1 | Cache offline | service worker aktywny, w cache aplikacja i plik mapy | ✅ 11 plików, w tym `index.html` i `praga.pmtiles` |
| 2 | Zgłoszenie bez sieci | zapis w telefonie, pasek „Brak sieci”, licznik kolejki | ✅ „Zapisane w telefonie. Wyślemy, gdy wróci zasięg.”, „Czeka na wysłanie: 1”, mapa wyboru miejsca działa z pliku |
| 3 | Sieć wraca, serwer nie odpowiada (503) | nic nie ginie, czytelny komunikat, ponawianie | ✅ pasek „Serwer nie odpowiada. Zmiany czekają w telefonie” z przyciskiem „Spróbuj teraz”, zgłoszenie dalej w kolejce |
| 4 | Serwer wraca | wysyłka kolejki, potwierdzenie u mieszkańca | ✅ kolejka pusta, ekran zmienia się na „Wysłane do sztabu.”, zgłoszenie jest w `/state` serwera |
| 5 | Serwer stracił bazę (uśpiony Render) | telefon odsyła swój stan | ✅ telefon poznał nowe `dbId` i odesłał 30 zasobów i 21 zgłoszeń; serwer ma komplet danych |
| 6 | Konflikt: zapas agregatu zmieniony offline na dwóch telefonach (25% i 75%) | ekran wyboru, jedno kliknięcie, ta sama wartość wszędzie | ✅ „Dwie wersje, wybierz właściwą” z obiema wartościami i godzinami; po wyborze 75% konflikt znika, telefon i serwer mają 75% |
| 7 | Zgłoszenie → sztab → reakcja | deduplikacja, wysłanie ekipy, status u mieszkańca | ✅ „21 zgłoszeń → 11 incydentów · 2 podejrzane”; po wysłaniu beczkowozu w „Moje zgłoszenia” jest „Pomoc w drodze: Logistyka: beczkowóz 1” |
| 8 | Bezczynność online | mały transfer | ✅ ok. 100 B na cykl pobierania co 15 s |

## Do poprawy

- **Duży transfer po odtworzeniu bazy serwera.** Odesłanie całego stanu to ok. 28 KB w górę, a potem ok. 29 KB w dół, bo telefon pobiera z powrotem własne zdarzenia od kursora 0. W czasie testu stało się to dwa razy (Render restartował serwer). Po T19 (MessagePack + deflate) ten sam stan to ok. 4,7 KB zamiast 27 KB. Zostaje pomysł na później: nie pobierać z powrotem zdarzeń, które telefon właśnie odesłał.
- **Punkty w tym samym miejscu zasłaniają się na mapie.** Przy Dworcu Wileńskim pinezka wody leży na pinezce agregatu, więc dotknięcie agregatu otwiera wodę. Z filtrem „Agregat” działa poprawnie. Na pokaz wystarczy filtr; docelowo lekkie przesunięcie pinezek albo lista punktów pod dotknięciem.

## Czego nie dało się sprawdzić automatycznie

- **Przeładowanie strony w prawdziwym trybie samolotowym.** Service worker i cache są potwierdzone (test 1), ale samo przeładowanie bez sieci trzeba sprawdzić ręcznie na telefonie: otworzyć stronę, włączyć tryb samolotowy, przeładować.
- **Kurier QR między dwoma telefonami** wymaga dwóch kamer, do przećwiczenia przed pokazem.

**Po testach** na serwerze zostały dane testowe (zgłoszenie braku wody, zmiana zapasu agregatu, wysłany beczkowóz). Przed pokazem: `#sztab` → **Reset demo**.
