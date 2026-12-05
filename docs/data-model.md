# Model danych i protokół synchronizacji

Źródło prawdy dla typów: [`shared/types.ts`](../shared/types.ts). Ten dokument wyjaśnia, jak ich używać.

## 1. Encje

| Encja | Klucz w zdarzeniach | Kto tworzy | Po co |
|---|---|---|---|
| **Zasób** (`Resource`) | `resource` | sztab, wolontariusz | Punkt na mapie: woda, agregat, ładowanie, apteka, schron, szpital, żywność. Ma stan, poziom zapasu i „świeżość” (`checkedAt`). |
| **Zgłoszenie** (`Report`) | `report` | mieszkaniec, wolontariusz, SMS | Surowa informacja: kategoria, miejsce, liczba osób, czy są osoby narażone, opis ≤ 100 znaków. |
| **Głos** (`Vote`) | `vote` | wolontariusz, mieszkaniec | Potwierdzenie albo zaprzeczenie zgłoszenia. Zasila wiarygodność. |
| **Incydent** (`Incident`) | `incident` | sztab | Wynik deduplikacji: wiele zgłoszeń, jeden incydent. Ma status i przypisaną ekipę. |
| **Ekipa** (`Team`) | `team` | sztab | Kto może pojechać: medyczna, straż, logistyka, wolontariusze. |
| **Meldunek** (`Checkin`) | `checkin` | mieszkaniec | „Jestem bezpieczny”: ile osób i gdzie. Id = deviceId, więc nowy meldunek z telefonu nadpisuje stary. Z meldunków i zgłoszeń liczymy też mapę ciszy (`shared/incidents/silence.ts`). |
| **Pacjent** (`Patient`) | `patient` | pacjent albo opiekun | Oddech: profil sprzętu (rodzaj, ile działa na baterii, zapas), adres i wskazówki dojścia, a w trakcie blackoutu stan na żywo: kiedy zgasł prąd, odczyt baterii, „pilne”, ostatni znak życia. Id = deviceId telefonu. |
| **Wizyta** (`Visit`) | `visit` | sztab, ratownik | Która ekipa jedzie do kogo, co wiezie, kiedy będzie i czym się skończyło. Status `assigned → en_route → on_site → done` widzą sztab, ratownik i pacjent. Pola krytyczne: `status`, `teamId`. |
| **Blackout** (`Outage`) | `outage` | sztab | Obszar bez prądu (środek + promień), np. z komunikatu operatora sieci. Kto mieszka w obszarze i się nie odezwał, dostaje szacunek czasu od początku awarii. |

Wiarygodność i priorytet (`IncidentScore`) **nie są przechowywane ani synchronizowane**. Liczymy je na bieżąco ze zgłoszeń i głosów, więc nie mogą się „rozjechać” między urządzeniami.

### Statusy incydentu

```
reported ──▶ verified ──▶ dispatched ──▶ resolved
    └──────────────▶ rejected (fałszywy alarm)
```

Zgłaszający widzi status incydentu, do którego trafiło jego zgłoszenie (`Report.incidentId`).

### Kategorie zgłoszeń i waga

| Kategoria | Kod SMS/QR | Grupa | Waga |
|---|---|---|---|
| `medical` pomoc medyczna | M | życie | 4 |
| `fire` pożar | F | życie | 4 |
| `trapped` uwięzieni | T | życie | 4 |
| `flood` zalanie | L | zdrowie | 3 |
| `water` brak wody | W | zdrowie | 3 |
| `power` brak prądu | P | infrastruktura | 2 |
| `blocked_road` nieprzejezdna droga | R | infrastruktura | 2 |
| `other` inne | O | informacja | 1 |

### Ile czasu zostało (`shared/patients/battery.ts`)

- Prąd zgasł o `powerOffAt`: zostało `batteryMin + backupMin − minuty od zgaśnięcia`.
- Jest odczyt z wyświetlacza (`batteryPct` o `batteryAt`): zostało `batteryPct% × batteryMin + backupMin − minuty od odczytu`.
- Brak sygnału, ale adres w obszarze blackoutu: liczymy od `Outage.startedAt` i oznaczamy jako szacunek.
- Dojazd ekipy: 5 min na wyjazd + odległość przy 20 km/h. „Zdąży”, gdy dojazd ≤ czas − 15 min; „na styk”, gdy ≤ czas; inaczej „nie zdąży” i ekipa bierze transport do szpitala.
- Kolejka sztabu: najpierw „pilne”, potem najmniej czasu; zabezpieczeni i osoby z prądem na końcu.

## 2. Zdarzenia (dziennik zmian)

Urządzenie nie wysyła „stanu bazy”, tylko **zdarzenia**. Każda zmiana to jeden `SyncEvent`:

```jsonc
{
  "id": "6f1c…",                   // UUID zdarzenia, klucz idempotencji
  "entity": "resource",
  "entityId": "a2b4…",
  "op": "update",                  // create = pełny obiekt, update = tylko zmienione pola
  "fields": { "level": 40, "status": "limited" },
  "hlc": "1764936000000-0003-7f3a9c",
  "base": { "level": "1764935000000-0000-11aa22", "status": "1764935000000-0000-11aa22" },
  "deviceId": "7f3a9c…",
  "channel": "online"              // online | qr | sms
}
```

- **Idempotencja:** serwer i klient ignorują zdarzenie o znanym `id`. Ta sama paczka może więc dotrzeć przez QR i przez internet bez dublowania.
- **Kolejka wychodząca (outbox):** zdarzenie trafia najpierw do IndexedDB i jest od razu stosowane lokalnie. Do serwera idzie, gdy jest sieć.
- `channel` ustawia odbiorca, żeby sztab widział, jaką drogą dotarła informacja.

## 3. Zegar HLC

Hybrid Logical Clock łączy czas zegara z licznikiem. Dzięki temu kolejność zmian jest spójna, nawet gdy zegary telefonów się różnią.

Format tekstowy (porównywalny jako napis): `"<ms, 13 cyfr>-<licznik, 4 cyfry hex>-<deviceId>"`.

- **Zmiana lokalna:** `ms = max(teraz, ostatni.ms)`; jeśli `ms` się nie zmienił, to `licznik + 1`, w przeciwnym razie `licznik = 0`.
- **Odbiór zdarzenia:** `ms = max(teraz, ostatni.ms, odebrany.ms)`; licznik podbijamy tak, żeby nowy znacznik był większy od obu.
- `deviceId` na końcu rozstrzyga remis, więc dwa znaczniki nigdy nie są równe.

## 4. Scalanie i konflikty

Każdy rekord lokalny (`LocalRecord`) pamięta znacznik HLC ostatniej zmiany **każdego pola** (`fieldHlc`).

1. **Zwykłe pola: LWW per pole.** Pole przyjmuje wartość ze zdarzenia, jeśli `event.hlc > fieldHlc[pole]`. Zmiany różnych pól tej samej encji nie kasują się nawzajem.
2. **Pola krytyczne** (`CRITICAL_FIELDS`: `resource.status`, `resource.level`, `incident.status`, `incident.teamId`):
   jeśli lokalne `fieldHlc[pole]` jest nowsze niż `event.base[pole]` (autor zmiany nie widział naszej wersji) i wartości się różnią, to obie strony zmieniły pole niezależnie. Wtedy:
   - tymczasowo stosujemy LWW (UI zawsze coś pokazuje),
   - zapisujemy `FieldConflict` i pokazujemy ekran **„Dwie wersje, wybierz”**,
   - wybór człowieka to nowe zdarzenie `update` z nowym HLC, więc rozstrzygnięcie trafia do wszystkich,
   - zmiana nowsza od obu wersji konfliktu (np. czyjeś rozstrzygnięcie) sama zamyka ten konflikt na każdym urządzeniu.

   Kod: [`shared/sync/merge.ts`](../shared/sync/merge.ts), testy obok.
3. `create` dla istniejącego `entityId` traktujemy jak `update` wszystkich pól.
4. Scenariusz demo ma stały, najstarszy możliwy znacznik (`ms = 0`). Każdy telefon wgrywa go o innej porze, a każda prawdziwa zmiana musi z nim wygrać bez fałszywych konfliktów.

## 5. API serwera

| Metoda | Ścieżka | Wejście | Wyjście |
|---|---|---|---|
| `POST` | `/sync/push` | `PushRequest { deviceId, events[] }` | `PushResponse { accepted[], rejected[], cursor }` |
| `GET` | `/sync/pull?since=<seq>&limit=<n>` | – | `PullResponse { events[], cursor, hasMore, dbId, resetAt }` |
| `POST` | `/demo/reset` | – | `DemoResetResponse { dbId, events }` |

- Serwer zapisuje zdarzenia w tabeli dziennika i nadaje im rosnący `seq`.
- Klient pamięta `cursor` i pobiera tylko nowsze zdarzenia (delty). Gdy `hasMore = true`, pobiera dalej.
- Kolejność cyklu: najpierw `push` outboxa, potem `pull`. Przy błędzie sieci ponawiamy z rosnącym odstępem (backoff).
- Serwer też stosuje LWW per pole do swojej tabeli stanu (wygodne do podglądu), ale prawdą jest dziennik.
- **Nowa baza serwera.** Każda baza ma własne `dbId`. Gdy telefon dostanie inne niż zapamiętane, kursor jest nieważny (numeracja zaczęła się od zera):
  - `resetAt = null` (baza zniknęła, np. uśpiony Render): telefon zeruje kursor i wkłada do outboxa cały swój stan, po jednym zdarzeniu na każdy znacznik HLC w rekordzie. Id tych zdarzeń zależy tylko od treści (`restore:<encja>:<id>:<hlc>`), więc kilka telefonów nie zdubluje danych.
  - `resetAt` ustawione (ktoś kliknął „Reset demo”): telefon czyści swoją bazę (zostaje `deviceId`) i pobiera scenariusz od zera.

## 6. Formaty kompaktowe (szczeble drabiny łączności)

- **Słabe łącze / QR:** te same `SyncEvent`, serializowane MessagePackiem i kompresowane deflate ([`shared/sync/wire.ts`](../shared/sync/wire.ts), [`shared/courier/packet.ts`](../shared/courier/packet.ts)). Telefon wysyła `/sync/push` jako `application/x-ct-pack` i prosi o ten format nagłówkiem `Accept`; bez nagłówka serwer odpowiada w JSON. Pełny scenariusz demo: 27 KB w JSON, 4,7 KB w paczce.
- **SMS:** jedno zgłoszenie w ≤ 160 znakach: kod kategorii (tabela wyżej), współrzędne, liczba osób, flaga osób narażonych, opis ≤ 100 znaków. Dokładny format ustala T31.

## 7. Prywatność

- Zgłaszający jest identyfikowany pseudonimowym `deviceId`, bez imienia i numeru telefonu (poza kanałem SMS).
- Lokalizacja jest potrzebna tylko w zgłoszeniu. Aplikacja nie śledzi pozycji w tle.
