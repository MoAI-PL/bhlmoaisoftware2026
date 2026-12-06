# Prezentacja: Odnalezieni

Maksymalnie 5 minut, 8 slajdów, ciemne tło, duży tekst. Mówimy we troje, każdy ma swój kawałek.

| Czas | Slajd | Kto mówi |
|---|---|---|
| 0:00–0:30 | 1. Problem | Kamila |
| 0:30–1:00 | 2. Rozwiązanie w jednym zdaniu | Kamila |
| 1:00–1:40 | 3. Jak to działa: A → B → C | Zuzanna |
| 1:40–3:20 | 4. Pokaz na żywo (filmik jako plan awaryjny) | Zuzanna prowadzi, Kamila i Łukasz grają |
| 3:20–3:45 | 5. Prywatność: haszowanie | Zuzanna |
| 3:45–4:10 | 6. Drabina łączności | Łukasz |
| 4:10–4:35 | 7. Skala: symulator | Łukasz |
| 4:35–5:00 | 8. Na co dzień i wdrożenie | Kamila |

Preeliminacje (12:00–13:00) odbywają się bez nas, tylko na podstawie prezentacji z maila i kodu. Dlatego slajd 4 ma link do filmiku, a slajdy mają screeny z prawdziwych telefonów, żeby jury bez nas zobaczyło, że to działa.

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
- A może jednym dotknięciem dać znać: „Wszystko w porządku”, „Potrzebuję pomocy” albo „Potrzebna pomoc medyczna”. Ta wiadomość idzie tą samą drogą.
- C idzie do A: „Szukaj w pobliżu” prowadzi po sile sygnału (ciepło-zimno), a bez sygnału strzałką do ostatniego zapisu lokalizacji.

**Mówimy:** „Kamila przed kryzysem daje rodzinie kod QR. Jej telefon nadaje hash, który zmienia się co kwadrans. Przechodzień zapisuje, że go widział i gdzie, ale nie wie, kogo minął. Rodzina zna sekret, więc rozpoznaje ślad i wie, gdzie szukać. Tą samą drogą idzie jedno dotknięcie: «Potrzebuję pomocy».”

### 4. Pokaz na żywo

**Na slajdzie:** tytuł „Pokaz: prawdziwe iPhone’y, telefon Kamili bez sieci”, 2–3 screeny (status u rodziny, czerwony ekran „Tuż obok”, „1 skok” na liście) i link do filmiku. W finale puszczamy filmik tylko, gdy pokaz na żywo nie ruszy.

Przebieg co do sekundy jest niżej w sekcji „Pokaz na żywo”.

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

**Pokazujemy:** symulator ze 150 osobami, scenariusz „ewakuacja dworca”, przyspieszenie 20×. Ślad dociera do rodziny po ok. 15 min symulacji, czyli po ok. 45 s na ekranie, a slajd ma 25 s. Dlatego Łukasz klika „Scenariusz: ewakuacja dworca” i przesuwa „Przyspieszenie” na 20× w osobnej karcie na początku slajdu 6 (3:45). Na slajdzie 7 przełącza kartę i komunikat „Ślad dotarł do rodziny po 15 min” już jest. Gdy coś nie zadziała, zostaje zrzut na slajdzie.

**Mówimy:** „Trzy telefony pokazują, że to działa. Symulator pokazuje, że przy 150 osobach na Pradze ślad dociera do rodziny w kwadrans, bez jednego masztu.”

### 8. Wdrożenie

**Na slajdzie:**
- Na co dzień: koncerty, juwenalia, festiwale, maratony, stadiony, góry bez zasięgu. Tam sieć pada z przeciążenia, a ludzie gubią znajomych i dzieci.
- Gmina lub wojewoda: apka jako część planu zarządzania kryzysowego.
- Służby (policja, PCK) dostają token ratownika, nie konkurujemy z nimi.
- Następne kroki: praca w tle, wersja na Androida, szyfrowanie pozycji.
- Kod, README i symulator: github.com/MoAI-PL/bhlmoaisoftware2026
- Moai Software: Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny

**Mówimy:** „Apka, której nikt nie ma w telefonie, w kryzysie nie pomoże. Dlatego Odnalezieni działają na co dzień: na juwenaliach czy koncercie, gdzie sieć i tak pada, znajomi i dzieci odnajdują się tą samą siatką. Kiedy przyjdzie blackout, apka już jest na telefonach. Dziękujemy.”

## Pokaz na żywo (1:40–3:20)

Pokazujemy na żywo to, co działa w każdej sali: status i „Szukaj w pobliżu” na dwóch telefonach. Przekazanie przez obcego (1 skok) pokazujemy we fragmencie filmiku, bo w sali trudno rozstawić trzy telefony poza zasięgiem.

**Przygotowanie przed wejściem:**
- Telefony Kamili i Łukasza z tą samą wersją apki, naładowane, Tryb niskiego zużycia i „Nie przeszkadzać” wyłączone.
- U Kamili tryb samolotowy z włączonym z powrotem Bluetooth. Telefon Łukasza ma internet tylko do pokazania ekranu na rzutniku.
- Na wszystkich telefonach włączony Tryb demo (30 s), apka otwarta na ekranie. Bez trybu demo u rodziny telefon nie rozpozna Kamili, a komunikat o statusie się nie pokaże.
- U Łukasza Kamila jest w Bliskich (QR zeskanowany wcześniej).
- Ekran telefonu Łukasza na rzutniku: udostępnianie ekranu w rozmowie (Discord albo Teams) na laptopie przy rzutniku, sprawdzone na próbie.
- Na próbie w tej sali sprawdzamy, z jakiej odległości ekran „Szukaj w pobliżu” jest zielony lub niebieski. Tam stoi Łukasz na starcie, zwykle 10–15 m od Kamili.
- Filmik otwarty w drugiej karcie, gotowy do puszczenia.

| Czas | Co się dzieje | Co mówi Zuzanna |
|---|---|---|
| 1:40 | Kamila stoi w rogu sali i pokazuje tryb samolotowy. Łukasz przy rzutniku, na ekranie jego zakładka Bliscy. | „Kamila nie ma sieci ani internetu. Łukasz to jej rodzina.” |
| 1:50 | Kamila stuka „Potrzebuję pomocy”. | „Kamila jednym dotknięciem daje znać, że potrzebuje pomocy.” |
| 2:00 | U Łukasza wibracja i duży komunikat u góry ekranu, na liście „Prosi o pomoc, przed chwilą”. | „Wiadomość przyszła przez Bluetooth, bez masztów. Telefony obok podałyby ją dalej, ale przeczytać może tylko rodzina.” |
| 2:15 | Łukasz stuka „Szukaj w pobliżu”. Zielony napis „NA ŻYWO”. | „Teraz Łukasz jej szuka. W ruinach albo w tłumie nie widać, gdzie kto jest.” |
| 2:25 | Łukasz idzie powoli do Kamili. Ekran zmienia się z niebieskiego przez żółty na czerwony, liczba metrów spada. | „Kolor i wibracje mówią, czy jest bliżej. Ciepło, cieplej…” |
| 2:50 | Przy Kamili czerwony ekran „Tuż obok, rozejrzyj się”. | „Znalazł ją.” |
| 2:55 | Na rzutniku 20 s filmiku: obcy przechodzień przenosi ślad, u rodziny „Prosi o pomoc… (1 skok)” i pinezka na mapie. | „A gdy rodzina jest daleko, ślad przenoszą obcy ludzie. Ich telefony nie wiedzą, kogo minęły. Jeden skok, jeden przechodzień.” |
| 3:20 | Koniec pokazu, slajd 5. | |

**Ekran telefonu Łukasza na rzutniku (sprawdzić rano):**
- Najprościej: rozmowa na Discordzie. Na laptopie przy rzutniku Łukasz (albo Zuzanna) jest zalogowany w Discordzie na komputerze, na telefonie Łukasza apka Discord.
- 📱 Telefon Łukasza: dołącza do kanału głosowego na prywatnym serwerze drużyny, wycisza mikrofon, stuka ikonę udostępniania ekranu i „Rozpocznij transmisję”. Potem wraca do apki Odnalezieni.
- 💻 Laptop: ten sam kanał głosowy, klika podgląd ekranu Łukasza i włącza pełny ekran. Dźwięk laptopa wyciszony, żeby nie było sprzężenia.
- Opóźnienie to zwykle 1–2 s, to wystarczy. Telefon musi mieć internet (Wi-Fi sali albo dane), telefon Kamili zostaje w trybie samolotowym.
- Zapas: Microsoft Teams działa tak samo (spotkanie, na telefonie „Udostępnij ekran”). Jeśli ktoś ma przejściówkę z iPhone’a na HDMI, kabel do rzutnika jest najpewniejszy i nie potrzebuje internetu.
- Gdy nic nie zadziała: puszczamy filmik.

**Jeśli pokaz nie ruszy w ciągu 20 s:** nie czekamy. Zuzanna mówi „Mamy nagranie tego samego z prób” i puszczamy filmik od początku.

**Pytanie o GPS w sali:** w budynku GPS bywa niedokładny o setki metrów. Apka mówi to wprost i prowadzi wtedy po sygnale Bluetooth, który działa wszędzie.

## Filmik (O20)

Do prezentacji wysyłanej mailem (link na slajdzie 4) i jako plan awaryjny w finale.

- Długość 60–90 s, poziomo. Nagrania ekranu telefonów (Centrum sterowania → Nagrywanie ekranu) obok obrazu z kamery.
- Telefony biorące udział w siatce nie filmują aparatem, bo apka schodzi wtedy w tło i iOS ogranicza Bluetooth. Scenę z boku filmuje osoba, której telefon akurat nie bierze udziału.
- Napisy na dole zamiast dźwięku, bez fikcyjnych imion.

| Nr | Ujęcie | Napis | Źródło |
|---|---|---|---|
| 1 | Telefon Kamili w trybie samolotowym | „Kamila: brak sieci i internetu” | nagranie ekranu Kamili |
| 2 | Kamila stuka „Potrzebuję pomocy” | „Jedno dotknięcie: daj znać bliskim” | nagranie ekranu Kamili |
| 3 | Łukasz idzie obok Kamili i dalej do Zuzanny | „Obcy przechodzień przenosi anonimowy ślad” | kamera |
| 4 | U Zuzanny komunikat z wibracją, „Prosi o pomoc… (1 skok)” | „Rodzina dostaje wiadomość przez jeden skok” | nagranie ekranu Zuzanny |
| 5 | Mapa z pinezką Kamili | „Gdzie i kiedy ją widziano” | nagranie ekranu Zuzanny |
| 6 | „Szukaj w pobliżu”: przejście od niebieskiego do czerwonego | „Szukaj w pobliżu: ciepło-zimno po sygnale” | kamera i nagranie ekranu obok |
| 7 | Bez sygnału: żółty „OSTATNI ZAPIS LOKALIZACJI” ze strzałką | „Bez sygnału: strzałka do ostatniego zapisu” | nagranie ekranu |
| 8 | Plansza „Odnalezieni” i link do repo | | |

- Plik: na laptopie, na pendrivie i jako link (YouTube niepubliczny albo dysk z dostępem przez link) na slajdzie 4.

## Testy przed prezentacją

Na wszystkich telefonach Tryb demo (30 s) i apka otwarta na ekranie. Komunikat o statusie bliskiego to baner w apce, nie powiadomienie systemowe.

**Test 1 (Kamila szukana, Łukasz rodzina):** wykrycie bez klikania („Widziano przed chwilą”), trzy statusy i „Już wysłane” przy powtórce, „Szukaj w pobliżu” na 10–15 m (zapisać, przy ilu metrach jest żółto i czerwono), ostatni zapis lokalizacji po wyłączeniu Bluetooth u Kamili i powrót do „NA ŻYWO” po włączeniu, mapa, „Sprawdź online”. Przy okazji nagrania ekranu do filmiku i screeny do README.

**Test 2 (Kamila szukana, Łukasz przechodzień, Zuzanna rodzina):** Kamila i Zuzanna na dwóch końcach budynku, Zuzanna nie słyszy Kamili bezpośrednio. Kamila stuka „Potrzebuję pomocy”, Łukasz stoi przy niej 30 s, wyłącza Bluetooth, idzie do Zuzanny i włącza Bluetooth dopiero przy niej. U Zuzanny „Prosi o pomoc… (1 skok)”, pinezka na mapie i „OSTATNI ZAPIS LOKALIZACJI” ze źródłem „wpis wysłany przez samą osobę (1 skok)”. Potem scena z kamery do filmiku i próba pokazu z rzutnikiem.

## Odpowiedzi na pytania jury

- **Prywatność?** Hashe zmieniają się co 15 minut, w trybie offline nie ma centralnego serwera, ślady znikają po 48 h, a skrzynka online widzi tylko hashe. Sekret nigdy nie opuszcza telefonu.
- **Dlaczego haszowanie?** Zrobiliśmy je zgodnie z radą mentorów. Obcy nie wiedzą, kogo minęli, i nie połączą sygnałów jednej osoby, więc apka nie nadaje się do śledzenia.
- **A służby?** Nie konkurujemy z policją i PCK. Rodzina może dać im token ratownika z hashami tylko z wybranych 6 godzin.
- **Co, gdy jeden kanał nie działa?** Drabina łączności: telefon–telefon, sam Bluetooth, skrzynka online, kody QR. Każdy szczebel działa bez masztów.
- **Ograniczenia?** W prototypie apka działa na pierwszym planie, bo iOS ogranicza Bluetooth w tle. Do wdrożenia potrzebna jest praca w tle i wersja na Androida (Nearby Connections).
- **Czym różnicie się od Bridgefy i Briar?** Tamte to komunikatory. My odnajdujemy ludzi i chronimy ich tożsamość, a przechodzień nie musi nic robić.
- **Skąd pewność, że to działa?** Testowaliśmy na trzech iPhone’ach w trybie samolotowym: rodzina zobaczyła ślad „Widziano przed chwilą (1 skok)” na mapie, a status „Prosi o pomoc” doszedł przez przechodnia. Filmik z testu jest na slajdzie 4. Symulator pokazuje to samo przy 150 osobach.
- **Telefon na rzutniku ma internet?** Tylko po to, żeby pokazać ekran na rzutniku. Telefon Kamili jest w trybie samolotowym, a wiadomość idzie przez Bluetooth.
- **A GPS w budynku?** Bywa niedokładny o setki metrów, więc apka mówi to wprost. „Szukaj w pobliżu” prowadzi wtedy po sile sygnału Bluetooth, które działa wszędzie.
- **Kto to zainstaluje przed kryzysem?** Ludzie instalują to, czego używają. Na koncertach, juwenaliach, festiwalach, maratonach i w górach sieć pada z przeciążenia albo jej nie ma, a ludzie gubią znajomych i dzieci. Organizator wydarzenia może polecić apkę na bilecie. Tak apka trafia na telefony, zanim przyjdzie blackout.
- **Ile kosztuje wdrożenie?** Apka działa na telefonach, które ludzie już mają. Serwer skrzynki to jedna mała usługa, a cała reszta działa bez infrastruktury.
