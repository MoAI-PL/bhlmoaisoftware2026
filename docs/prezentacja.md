# Prezentacja: Odnalezieni

Maksymalnie 5 minut, 8 slajdów, ciemne tło, duży tekst. Mówimy we troje, każdy ma swój kawałek.

| Czas | Slajd | Kto mówi |
|---|---|---|
| 0:00–0:40 | 1. Problem | Kamila |
| 0:40–1:10 | 2. Rozwiązanie w jednym zdaniu | Kamila |
| 1:10–1:40 | 3. Jak to działa: A → B → C | Zuzanna |
| 1:40–3:20 | 4. Scenka na żywo (wideo jako plan awaryjny) | Łukasz prowadzi, Kamila i Zuzanna grają |
| 3:20–3:45 | 5. Prywatność: haszowanie | Zuzanna |
| 3:45–4:10 | 6. Drabina łączności | Zuzanna |
| 4:10–4:40 | 7. Skala: symulator | Łukasz |
| 4:40–5:00 | 8. Wdrożenie i podziękowanie | Kamila |

## Slajdy

### 1. Problem

**Na slajdzie:**
- Blackout, powódź, ewakuacja: sieć komórkowa i internet padają.
- Rodziny się rozdzielają: dzieci, osoby starsze.
- Find My szuka rzeczy, nie ludzi, i potrzebuje internetu.

**Mówimy:** „Wyobraźcie sobie ewakuację dworca w czasie blackoutu. Telefony nie mają zasięgu, a mama nie wie, gdzie jest jej córka. Dziś żadna popularna apka jej nie pomoże, bo wszystkie potrzebują internetu.”

### 2. Rozwiązanie

**Na slajdzie (duże litery):**
> Odnalezieni: siatka telefonów, która odnajduje ludzi bez internetu.

**Mówimy:** „Każdy telefon z naszą apką jest małą latarnią i jednocześnie skrzynką pocztową. Nadaje anonimowy sygnał i zapisuje sygnały innych, a potem podaje je dalej, aż dotrą do rodziny.”

### 3. Jak to działa

**Na slajdzie:** schemat z trzema telefonami.
```
A (szukana) ──Bluetooth──▶ B (przechodzień) ──telefon–telefon──▶ C (rodzina)
nadaje zmienny hash        zapisuje „widziałem” + GPS          zna sekret A, rozpoznaje ślad
```
- Przed kryzysem: A daje bliskim swój kod QR (sekret).
- B nie wie, kogo minął. Widzi tylko losowe bajty.
- C przelicza hashe i znajduje A na mapie.

### 4. Scenka na żywo

**Na slajdzie:** tytuł „Pokaz: 3 iPhone’y w trybie samolotowym” i miejsce na wideo z O20, gdyby Bluetooth w sali zawiódł.

Przebieg co do sekundy jest niżej w sekcji „Scenka”.

### 5. Prywatność: haszowanie

**Na slajdzie:**
- Identyfikator = HMAC(sekret, czas), zmienia się co 15 minut.
- Obcy nie wiedzą, kto to, i nie połączą dwóch sygnałów jednej osoby.
- Ślady znikają po 48 h. Nie ma centralnej bazy.
- Ratownicy dostają token tylko z wybranych 6 godzin, nie stały sekret.

**Mówimy:** „Haszowanie zrobiliśmy tak, jak radzili mentorzy: przechodzień pomaga, nie wiedząc komu, a nikt nie może nikogo śledzić.”

### 6. Drabina łączności

**Na slajdzie:**

| Szczebel | Kiedy |
|---|---|
| 1. Telefon ↔ telefon (Bluetooth + Wi-Fi bezpośrednio) | brak sieci |
| 2. Sam Bluetooth | Wi-Fi wyłączone |
| 3. Skrzynka online (tylko hashe) | ktoś złapie internet |
| 4. Kody QR z paczką śladów | nic innego nie działa |

**Mówimy:** „Każdy szczebel działa bez masztów. Gdy jeden zawiedzie, ślad idzie następnym, zawsze jako ten sam anonimowy JSON.”

### 7. Skala

**Na slajdzie:** zrzut symulatora i link https://moai-pl.github.io/bhlmoaisoftware2026/

**Pokazujemy:** symulator ze 150 osobami, scenariusz „ewakuacja dworca”, przyspieszenie 10×. Czekamy na komunikat, po ilu minutach ślad dotarł do rodziny.

**Mówimy:** „Trzy telefony pokazują, że to działa. Symulator pokazuje, że przy 150 osobach na Pradze ślad dociera do rodziny w kilka minut, bez jednego masztu.”

### 8. Wdrożenie

**Na slajdzie:**
- Na co dzień: koncerty, juwenalia, festiwale, maratony, stadiony, góry bez zasięgu. Tam sieć pada z przeciążenia, a ludzie gubią znajomych i dzieci.
- Gmina lub wojewoda: apka jako część planu zarządzania kryzysowego.
- Służby (policja, PCK) dostają token ratownika, nie konkurujemy z nimi.
- Następne kroki: praca w tle, wersja na Androida, szyfrowanie pozycji.
- Kod, README i symulator: github.com/MoAI-PL/bhlmoaisoftware2026
- Moai Software: Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny

**Mówimy:** „Apka kryzysowa, której nikt nie ma w telefonie, w kryzysie nie pomoże. Dlatego Odnalezieni są przydatni na co dzień: na juwenaliach czy koncercie, gdzie przy tysiącach ludzi sieć i tak nie działa, znajomi i rodzice dzieci odnajdują się tą samą siatką. Kiedy przyjdzie blackout, apka jest już na telefonach. Dziękujemy. Chętnie odpowiemy na pytania.”

## Scenka (1:40–3:20)

**Przygotowanie przed wejściem:**
- 3 iPhone’y z tą samą wersją apki, naładowane, Tryb niskiego zużycia wyłączony.
- Wszędzie tryb samolotowy, a Bluetooth i Wi-Fi z powrotem włączone.
- Tryb demo (30 s) włączony, ekrany nie gasną.
- Bazy wyczyszczone (Diagnostyka → Wyczyść bazę).
- **Mapa offline:** jeszcze z internetem, w sali, każdy otwiera zakładkę Mapa i chwilę przesuwa i przybliża okolicę. W trybie samolotowym MapKit pokazuje tylko podkład z pamięci, a bez tego mapa jest szara (tak było na teście o 01:57).
- **GPS:** przed scenką telefony leżą chwilę przy oknie; w Diagnostyce GPS ma mieć dokładność poniżej 100 m (na teście był moment z ±1035 m po dłuższym czasie w budynku).
- Na telefonie A imię „Ania”, u C (rodzina) Ania jest w Bliskich ze statusem „Brak sygnału w siatce (nie znaleziono nie znaczy zaginęła)”.
- U C otwarta zakładka Bliscy, u B otwarta Diagnostyka.
- C stoi po drugiej stronie sali, poza zasięgiem A (sprawdzić na próbie, w sali to ok. 20–30 m).
- Kabel HDMI albo AirPlay z telefonu C na rzutnik, żeby jury widziało ekran rodziny.

| Czas | Co się dzieje | Co mówi Łukasz |
|---|---|---|
| 1:40 | Kamila (A, „Ania”) stoi przy jury, Zuzanna (C, „rodzina”) na drugim końcu sali. Pokazujemy tryb samolotowy. | „Wszystkie trzy telefony są w trybie samolotowym. Nie ma sieci ani internetu.” |
| 1:55 | Na rzutniku ekran C: Ania, „Brak sygnału w siatce”. | „Mama szuka Ani. Jej telefon nic o niej nie wie.” |
| 2:05 | Łukasz (B, przechodzień) przechodzi obok Ani i chwilę stoi. | „Jestem przypadkowym przechodniem. Nie znam Ani.” |
| 2:25 | U B wibracja i pomarańczowy komunikat „Zapisano anonimowy ślad #…, ok. 2 m”. Łukasz pokazuje ekran jury. | „Mój telefon zapisał anonimowy ślad i pozycję GPS. Nie wiem, czyj to ślad, widzę tylko losowe bajty.” |
| 2:40 | Łukasz idzie do Zuzanny i staje obok. | „Idę dalej, jak zwykły człowiek na ewakuacji.” |
| 2:55 | Telefony same wymieniają ślady. U C wibracja i komunikat, na liście: „Ania, widziana przed chwilą (1 skok)”. | „Telefony same wymieniły się śladami, bez internetu.” |
| 3:05 | Zuzanna przełącza na zakładkę Mapa: czerwona pinezka Ani z okręgiem. | „Mama widzi, gdzie i kiedy widziano Anię. Znalezione przez jednego przechodnia.” |
| 3:20 | Koniec scenki, slajd 5. | |

**Jeśli scenka nie ruszy w ciągu 30 s od przejścia B:** nie czekamy, Łukasz mówi „Mamy nagranie tej samej scenki z prób” i puszczamy wideo z O20 na slajdzie 4.

## Wideo (O20, plan awaryjny)

- Długość 60–80 s, poziomo, telefon nagrywający na statywie albo opartym.
- Ta sama scenka co wyżej, ale pokazana z bliska: tryb samolotowy, mijanie, komunikat u B, ekran C z „Ania, widziana przed chwilą (1 skok)” i mapa.
- Krótkie napisy na dole zamiast dźwięku: „Tryb samolotowy”, „Przechodzień mija Anię”, „Ślad zapisany”, „Przechodzień mija rodzinę”, „Rodzina widzi Anię”.
- Na końcu 3 s planszy z nazwą „Odnalezieni”.
- Plik wklejony na slajd 4, osobna kopia na pendrivie i na laptopie.

## Odpowiedzi na pytania jury

- **Prywatność?** Hashe zmieniają się co 15 minut, w trybie offline nie ma centralnego serwera, ślady znikają po 48 h, a skrzynka online widzi tylko hashe. Sekret nigdy nie opuszcza telefonu.
- **Dlaczego haszowanie?** Zrobiliśmy je zgodnie z radą mentorów. Obcy nie wiedzą, kogo minęli, i nie połączą sygnałów jednej osoby, więc apka nie nadaje się do śledzenia.
- **A służby?** Nie konkurujemy z policją i PCK. Rodzina może dać im token ratownika z hashami tylko z wybranych 6 godzin.
- **Co, gdy jeden kanał nie działa?** Drabina łączności: telefon–telefon, sam Bluetooth, skrzynka online, kody QR. Każdy szczebel działa bez masztów.
- **Ograniczenia?** W prototypie apka działa na pierwszym planie, bo iOS ogranicza Bluetooth w tle. Do wdrożenia potrzebna jest praca w tle i wersja na Androida (Nearby Connections).
- **Czym różnicie się od Bridgefy i Briar?** Tamte to komunikatory. My odnajdujemy ludzi i chronimy ich tożsamość, a przechodzień nie musi nic robić.
- **Skąd pewność, że to działa?** Wczoraj w nocy zrobiliśmy test na trzech iPhone’ach w trybie samolotowym: rodzina zobaczyła ślad „widziana przed chwilą, ok. 5 m (1 skok)” na mapie. Symulator pokazuje to samo przy 150 osobach.
- **Kto to zainstaluje przed kryzysem?** Ludzie instalują to, czego używają. Na koncertach, juwenaliach, festiwalach, maratonach i w górach sieć pada z przeciążenia albo jej nie ma, a ludzie gubią znajomych i dzieci. Organizator wydarzenia może polecić apkę na bilecie. Tak apka trafia na telefony, zanim przyjdzie blackout.
- **Ile kosztuje wdrożenie?** Apka działa na telefonach, które ludzie już mają. Serwer skrzynki to jedna mała usługa, a cała reszta działa bez infrastruktury.
