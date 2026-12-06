# Prezentacja: Odnalezieni

Maksymalnie 5 minut, 10 slajdów, ciemne tło, duży tekst. Mówi Zuzanna przez całe 5 minut. Kamila i Łukasz grają w pokazie na żywo i obsługują symulator. Kolejność: najpierw historia i problem, potem proste rozwiązanie, pokaz, a dopiero na końcu szczegóły techniczne i wdrożenie.

| Czas | Slajd | Kto mówi |
|---|---|---|
| 0:00–0:15 | 1. Otwarcie: jeden alarm | Zuzanna |
| 0:15–0:50 | 2. Problem: gdy sieć pada | Zuzanna |
| 0:50–1:15 | 3. Rozwiązanie w jednym zdaniu | Zuzanna |
| 1:15–1:40 | 4. Ten sam alarm z Odnalezionymi | Zuzanna |
| 1:40–3:20 | 5. Pokaz na żywo (filmik jako plan awaryjny) | Zuzanna prowadzi, Kamila i Łukasz grają |
| 3:20–3:40 | 6. Prywatność: haszowanie | Zuzanna |
| 3:40–4:00 | 7. Drabina łączności | Zuzanna (Łukasz klika w symulatorze) |
| 4:00–4:25 | 8. Skala: symulator i film 3D | Zuzanna (Łukasz przełącza na symulator) |
| 4:25–4:40 | 9. Czym się różnimy | Zuzanna |
| 4:40–5:00 | 10. Na co dzień i wdrożenie | Zuzanna |

Preeliminacje (12:00–13:00) odbywają się bez nas, tylko na podstawie prezentacji z maila i kodu. Dlatego film 3D idzie w mailu jako osobny plik, a slajd 5 pokazuje kadry z tego filmu. Gdy po teście będą zrzuty z prawdziwych telefonów, wystarczy zapisać je w folderze prezentacji jako screen-1.png, screen-2.png i screen-3.png i przebudować slajdy: skrypt sam podmieni kadry na zrzuty. Tekst do mówienia jest też w notatkach prelegenta w pliku PPTX.

To samo hasło otwiera i zamyka prezentację: „Telefony obok siebie podają sobie ślad, aż dotrze do Twojej rodziny”. Przykład z przechodniem, który łączy skupiska ludzi, pojawia się dwa razy: przy rozwiązaniu (slajd 3) i przy skali (slajd 8).

### Pliki i format (zgodnie z FAQ organizatorów)

Organizatorzy zalecają PDF albo PPTX, a HTML tylko na własne ryzyko. Filmiki trzeba wysłać też osobno (załącznik albo link w mailu), żeby jury mogło je odpalić poza prezentacją. Pliki leżą w folderze z prezentacją, poza repozytorium:

| Plik | Do czego |
|---|---|
| `Odnalezieni.pptx` | główna wersja: przejścia między slajdami i elementy pojawiające się po kolei same, bez klikania; notatki prelegenta |
| `Odnalezieni.pdf` | do maila: końcowy wygląd każdego slajdu |
| `film-3d/odnalezieni-3d.mp4` | film 3D (52 s) do slajdu 8 i jako osobny załącznik do maila |
| `prezentacja-html/index.html` | zapasowa wersja HTML z animacjami, tylko na naszym laptopie |

💻 **PowerPoint w finale:** otwórz `Odnalezieni.pptx`, F5. Strzałka w prawo przechodzi dalej, elementy slajdu pojawiają się same w ciągu kilku sekund. Notatki: Pokaz slajdów → „Użyj widoku prezentera”.

💻 **Wersja HTML:** skopiuj `film-3d/odnalezieni-3d.mp4` do folderu `prezentacja-html/` (obok `index.html`), otwórz `index.html` w Chrome, F11 albo F na pełny ekran, strzałki albo spacja przełączają slajdy, S otwiera okno z notatkami i zegarem (przeciągnij je na laptop). Działa bez internetu poza linkami.

💻 **Mail (wysyła człowiek):** w załączniku `Odnalezieni.pdf` i `Odnalezieni.pptx`, osobno filmik z testu i `odnalezieni-3d.mp4` (albo linki do nich).

## Slajdy

### 1. Otwarcie: jeden alarm

**Na slajdzie:** trzy godziny jak w dzienniku i jedno duże pytanie.
- 12:04 Alert RCB. Syreny.
- 12:06 Sieć przeciążona. „Brak połączenia”.
- 12:10 Twoje dziecko w schronie przy szkole. Ty w innym.
- **Gdzie jest moje dziecko?**
- Mały napis pod logo: hasło „Telefony obok siebie podają sobie ślad, aż dotrze do Twojej rodziny”.

**Mówimy (spokojnie, z pauzami):** „Dwunasta cztery: alert i syreny. Dwie minuty później sieć jest przeciążona. Twoje dziecko jest w schronie przy szkole, Ty w innym. Gdzie ono jest?”

### 2. Problem: gdy sieć pada, bliscy tracą się z oczu

**Na slajdzie:** trzy karty z dużymi liczbami i źródła małym drukiem.
- **34 h:** Strefa Gazy, październik 2023, bez telefonu i internetu. Rodziny czekały dni, żeby dowiedzieć się, czy bliscy żyją.
- **3 województwa:** 10 września 2025 Alert RCB w lubelskim, podkarpackim i podlaskim po naruszeniu przestrzeni powietrznej przez drony. We wrześniu 2026 syreny w Lublinie.
- **4 osoby, 4 miejsca:** dzieci w szkole, rodzice w pracy, dziadkowie w domu. W alarmie każdy trafia do innego schronu.
- Pod spodem: „Find My, Life360 i komunikatory potrzebują internetu. Gdy go nie ma, nie wiesz, gdzie są Twoi bliscy.”
- Źródła: NPR, 31.10.2023 („Gaza’s 34-hour phone and internet blackout”); Polsat News, 10.09.2025; Euronews, 17.09.2026.

**Mówimy:** „To nie jest wymyślony scenariusz. W Strefie Gazy w październiku 2023 roku przez 34 godziny nie działał ani telefon, ani internet, a rodziny przez kilka dni nie wiedziały, czy ich bliscy żyją. W Polsce we wrześniu 2025 roku Alert RCB dostali mieszkańcy trzech województw, gdy nad wschodem kraju były drony. A zwykła rodzina w ciągu dnia jest w czterech różnych miejscach. W alarmie każdy trafia do innego schronu, a apki, które znamy, bez internetu milczą.”

O Gazie mówimy tylko o skutku dla rodzin (brak łączności, niepewność), bez polityki.

### 3. Rozwiązanie w jednym zdaniu

**Na slajdzie (duże litery):**
> Telefony obok siebie podają sobie ślad, aż dotrze do Twojej rodziny. Bez internetu. Bez masztów.

Pod spodem schemat z trzema telefonami: Twoje dziecko (nadaje sygnał) → obcy przechodzień (niesie ślad, nie wie czyj) → Ty (widzisz, gdzie i kiedy je widziano). Na dole pasek: „Na przykład: jeden przechodzień łączy dwa skupiska ludzi w jedną siatkę” i jednym dotknięciem „Wszystko w porządku”, „Potrzebuję pomocy”, „Potrzebna pomoc medyczna” idzie tą samą drogą.

**Mówimy:** „Nasz pomysł jest prosty. Telefony obok siebie podają sobie ślad, aż dotrze do Twojej rodziny. Telefon dziecka nadaje sygnał. Obcy człowiek przechodzi obok i jego telefon zabiera ślad, nie wiedząc czyj. Gdy dojdzie do Ciebie, widzisz, gdzie i kiedy widziano Twoje dziecko. Bez internetu i bez masztów. Wystarczy jeden przechodzień, żeby połączyć dwa skupiska ludzi w jedną siatkę.”

### 4. Ten sam alarm z Odnalezionymi

**Na slajdzie:** trzy kroki na osi czasu i karta „Tak widzi to rodzic” (schemat, nie zrzut ekranu).
- 12:06 Dziecko stuka „Wszystko w porządku”.
- 12:15 Ludzie w schronie i na ulicy niosą ślad, ich telefony nie wiedzą, kogo minęły.
- 12:21 Rodzic widzi status i miejsce, „Szukaj w pobliżu” prowadzi na miejscu.
- Karta: „Wszystko w porządku”, „Widziano 3 min temu”, „ok. 400 m na północ, 1 skok”, przycisk „Szukaj w pobliżu”.

**Mówimy:** „Ten sam alarm z Odnalezionymi. Dziecko stuka «Wszystko w porządku». Ludzie w schronie i na ulicy niosą ten ślad dalej. Kilkanaście minut później rodzic widzi status, czas i miejsce, a «Szukaj w pobliżu» prowadzi go do dziecka. Pokażemy to teraz na prawdziwych telefonach.”

### 5. Pokaz na żywo

**Na slajdzie:** tytuł „Pokaz: prawdziwe iPhone’y, telefon Kamili bez sieci”, dwa kadry z filmu 3D i kadr z symulatora (sygnał z kieszeni, obcy łapią ślad, skupiska w siatce) i karta z filmem 3D. Po teście kadry zamieniamy na zrzuty z telefonów (status u rodziny, czerwony ekran „Tuż obok”, „1 skok” na liście). W finale puszczamy filmik tylko, gdy pokaz na żywo nie ruszy.

Przebieg co do sekundy jest niżej w sekcji „Pokaz na żywo”.

### 6. Prywatność: obcy pomagają, nie wiedząc komu

**Na slajdzie:**
- Sygnał telefonu = HMAC(sekret, czas). Sekret zna tylko rodzina (kod QR).
- 15 min: co tyle zmienia się sygnał. 48 h: po tylu ślady znikają. 0 centralnych baz w trybie offline.
- Token ratownika (ślady tylko z ostatnich 6 h) jest w odpowiedziach na pytania jury, nie na slajdzie.

**Na początku slajdu Łukasz** otwiera w osobnej karcie https://moai-pl.github.io/bhlmoaisoftware2026/. Domyślny scenariusz „Skupiska ludzi w mieście” rusza sam.

**Mówimy:** „Apka nie może służyć do śledzenia. Sygnał to hash z sekretu i czasu, zmienia się co 15 minut. Sekret zna tylko rodzina. Ślady znikają po 48 godzinach i nie ma centralnej bazy.”

### 7. Drabina łączności

**Na slajdzie:**

| Szczebel | Kiedy |
|---|---|
| 1. Telefon ↔ telefon (Bluetooth + Wi-Fi bezpośrednio) | brak sieci |
| 2. Sam Bluetooth | Wi-Fi wyłączone |
| 3. Skrzynka online (tylko hashe) | ktoś złapie internet |
| 4. Kody QR z paczką śladów | nic innego nie działa |

**Na początku slajdu Łukasz** w karcie symulatora klika „Scenariusz: skupiska ludzi w mieście” (symulacja zaczyna się od nowa). Na slajdzie 8 przechodnie łączą już skupiska, a ślad zbliża się do rodziny.

**Mówimy:** „Ślad ma cztery drogi i żadna nie potrzebuje masztów. Telefon do telefonu, sam Bluetooth, skrzynka online, gdy ktoś na chwilę złapie internet, i kody QR. Gdy jedna zawiedzie, ślad idzie następną.”

### 8. Skala

**Na slajdzie:** duży zrzut symulatora „Skupiska ludzi w mieście” (skupiska połączone pomarańczowymi liniami i baner „Ślad dotarł do rodziny”), hasło „Jeden przechodzień łączy skupiska”, liczby 220 osób, ≤ 10 skoków, 0 masztów i link https://moai-pl.github.io/bhlmoaisoftware2026/.

**Pokazujemy:** kartę z symulatorem (Łukasz uruchomił scenariusz od nowa na początku slajdu 7, więc przechodnie właśnie łączą skupiska). Gdy coś nie zadziała, zostaje zrzut albo film 3D.

**Co jest w symulatorze:** ludzie w kilku skupiskach w losowych miejscach Pragi (przystanek, szkoła, schron, sklep, park, osiedle) i przechodnie, którzy chodzą między nimi. Mapa jest blisko, więc każda pomarańczowa linia to widoczne połączenie dwóch telefonów w zasięgu Bluetooth. Szukana osoba jest w jednym skupisku, rodzina w innym. Każde skupisko to osobna siatka, dopóki przechodzień nie przeniesie śladu dalej. Ślad dociera do rodziny po kilkunastu minutach czasu symulacji (protokół pozwala na najwyżej 10 skoków).

**Mówimy:** „Trzy telefony pokazują, że to działa. Symulator pokazuje skalę: kilkaset osób w skupiskach w różnych miejscach miasta. Każda pomarańczowa linia to dwa telefony w zasięgu Bluetooth. Skupiska są od siebie za daleko, więc to osobne siatki. Łączą je przechodnie: kto przejdzie z jednego skupiska do drugiego, przenosi ślad. Po kilkunastu minutach ślad jest u rodziny. Bez jednego masztu.”

### 9. Czym się różnimy

**Na slajdzie:** tabela.

| | Działa bez internetu | Pokazuje, gdzie i kiedy widziano bliskiego | Obcy nie wiedzą, kogo mijają |
|---|---|---|---|
| Life360, udostępnianie lokalizacji | ✗ | ✓ | – |
| Find My | ✗ | ✗ | ✓ |
| Bridgefy i komunikatory mesh | ✓ | ✗ | – |
| **Odnalezieni** | ✓ | ✓ | ✓ |

**Mówimy:** „Apki lokalizacyjne potrzebują internetu. Komunikatory mesh działają bez niego, ale nie powiedzą, gdzie jest Twoje dziecko. Odnalezieni robią jedno i drugie, a obcy nie wiedzą, komu pomagają.”

### 10. Na co dzień i wdrożenie

**Na slajdzie:**
- Na co dzień: koncerty, juwenalia, festiwale, maratony, stadiony, góry bez zasięgu. Tam sieć pada z przeciążenia, a ludzie gubią znajomych i dzieci.
- Gmina lub wojewoda: apka jako część planu zarządzania kryzysowego.
- Służby (policja, PCK) dostają token ratownika, nie konkurujemy z nimi.
- Następne kroki: praca w tle, wersja na Androida, szyfrowanie pozycji.
- Kod, README i symulator: github.com/MoAI-PL/bhlmoaisoftware2026
- Na dole to samo hasło co na początku: „Telefony obok siebie podają sobie ślad, aż dotrze do Twojej rodziny”.
- Moai Software: Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny

**Mówimy:** „Apka, której nikt nie ma w telefonie, w kryzysie nie pomoże. Dlatego Odnalezieni działają na co dzień: na juwenaliach czy koncercie, gdzie sieć i tak pada, znajomi i dzieci odnajdują się tą samą siatką. Kiedy przyjdzie alarm, apka już jest na telefonach. Telefony obok siebie podają sobie ślad, aż dotrze do Twojej rodziny. Dziękujemy.”

## Pokaz na żywo (1:40–3:20)

Pokazujemy na żywo to, co działa w każdej sali: status i „Szukaj w pobliżu” na dwóch telefonach. Przekazanie przez obcego (2 skoki: Kamila → Łukasz → Zuzanna) pokazujemy we fragmencie filmiku, bo w sali trudno rozstawić trzy telefony poza zasięgiem.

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
| 2:55 | Na rzutniku 20 s filmiku: obcy przechodzień przenosi ślad, u rodziny „Daje znać: wszystko w porządku, 2 skoki” i pinezka na mapie. | „A gdy rodzina jest daleko, ślad przenoszą obcy ludzie. Ich telefony nie wiedzą, kogo minęły. Dwa skoki: od Kamili do przechodnia i od przechodnia do rodziny.” |
| 3:20 | Koniec pokazu, slajd 6. | |

**Ekran telefonu Łukasza na rzutniku (sprawdzić rano):**
- Najprościej: rozmowa na Discordzie. Na laptopie przy rzutniku Łukasz (albo Zuzanna) jest zalogowany w Discordzie na komputerze, na telefonie Łukasza apka Discord.
- Telefon Łukasza: dołącza do kanału głosowego na prywatnym serwerze drużyny, wycisza mikrofon, stuka ikonę udostępniania ekranu i „Rozpocznij transmisję”. Potem wraca do apki Odnalezieni.
- Laptop: ten sam kanał głosowy, klika podgląd ekranu Łukasza i włącza pełny ekran. Dźwięk laptopa wyciszony, żeby nie było sprzężenia.
- Opóźnienie to zwykle 1–2 s, to wystarczy. Telefon musi mieć internet (Wi-Fi sali albo dane), telefon Kamili zostaje w trybie samolotowym.
- Zapas: Microsoft Teams działa tak samo (spotkanie, na telefonie „Udostępnij ekran”). Jeśli ktoś ma przejściówkę z iPhone’a na HDMI, kabel do rzutnika jest najpewniejszy i nie potrzebuje internetu.
- Gdy nic nie zadziała: puszczamy filmik.

**Jeśli pokaz nie ruszy w ciągu 20 s:** nie czekamy. Zuzanna mówi „Mamy nagranie tego samego z prób” i puszczamy filmik od początku.

**Pytanie o GPS w sali:** w budynku GPS bywa niedokładny o setki metrów. Apka mówi to wprost i prowadzi wtedy po sygnale Bluetooth, który działa wszędzie.

## Filmik (O20)

Do prezentacji wysyłanej mailem (link na slajdzie 5) i jako plan awaryjny w finale.

- Długość 60–90 s, poziomo. Nagrania ekranu telefonów (Centrum sterowania → Nagrywanie ekranu) obok obrazu z kamery.
- Telefony biorące udział w siatce nie filmują aparatem, bo apka schodzi wtedy w tło i iOS ogranicza Bluetooth. Scenę z boku filmuje osoba, której telefon akurat nie bierze udziału.
- Napisy na dole zamiast dźwięku, bez fikcyjnych imion.

| Nr | Ujęcie | Napis | Źródło |
|---|---|---|---|
| 1 | Telefon Kamili w trybie samolotowym | „Kamila: brak sieci i internetu” | nagranie ekranu Kamili |
| 2 | Kamila stuka „Potrzebuję pomocy” | „Jedno dotknięcie: daj znać bliskim” | nagranie ekranu Kamili |
| 3 | Łukasz idzie obok Kamili i dalej do Zuzanny | „Obcy przechodzień przenosi anonimowy ślad” | kamera |
| 4 | U Zuzanny komunikat z wibracją, „Daje znać: wszystko w porządku, 2 skoki” | „Rodzina dostaje wiadomość przez przechodnia” | nagranie ekranu Zuzanny |
| 5 | Mapa z pinezką Kamili | „Gdzie i kiedy ją widziano” | nagranie ekranu Zuzanny |
| 6 | „Szukaj w pobliżu”: przejście od niebieskiego do czerwonego | „Szukaj w pobliżu: ciepło-zimno po sygnale” | kamera i nagranie ekranu obok |
| 7 | Bez sygnału: żółty „OSTATNI ZAPIS LOKALIZACJI” ze strzałką | „Bez sygnału: strzałka do ostatniego zapisu” | nagranie ekranu |
| 8 | Plansza „Odnalezieni” i link do repo | | |

- Plik: na laptopie, na pendrivie i jako link (YouTube niepubliczny albo dysk z dostępem przez link) na slajdzie 5.

### Film 3D (O42)

Osobny, krótki film (52 s, 1920×1080, bez dźwięku) zrobiony w three.js, poza repozytorium: `film-3d/odnalezieni-3d.mp4` w folderze z prezentacją. Szare manekiny, szare bloki, ciemna Wisła i jeden pomarańczowy kolor dla siatki.

| Nr | Czas | Ujęcie | Napis |
|---|---|---|---|
| 1 | 0–9 s | Manekin na przystanku po drugiej stronie Wisły wsiada do tramwaju, ludzie obok łapią jego sygnał | „Jeden człowiek wsiada do tramwaju” |
| 2 | 9–20 s | Tramwaj jedzie Mostem Poniatowskiego, nad nim pulsuje sygnał telefonu | „Bez internetu. Telefon w kieszeni nadaje sygnał” |
| 3 | 20–30 s | Tramwaj dojeżdża pod stadion w trakcie meczu, zapalają się pierwsze linie do kibiców | „Pod stadionem trwa mecz. Telefony łapią ślad” |
| 4 | 30–43 s | Kamera się oddala, siatka rozchodzi się falą po stadionie, licznik „+N osób w siatce” | „Cały stadion połączony z miastem” |
| 5 | 43–52 s | Widok z góry: Wisła, most, cały stadion w siatce | „Odnalezieni. Siatka, która odnajduje bliskich bez internetu” i adres repozytorium |

**Montaż (robi człowiek):**
- 💻 PowerPoint: na slajdzie 8 Wstaw → Wideo → To urządzenie → `odnalezieni-3d.mp4`, ustaw w miejscu zrzutu symulatora, karta Odtwarzanie → Uruchom: Automatycznie. Zapisz kopię i sprawdź F5, czy film rusza sam.
- 💻 Filmik z testu: ujęcia 3–4 (20–43 s) pasują na koniec filmiku z telefonów jako „a tak to wygląda w skali miasta”. Wystarczy przyciąć w Clipchamp albo Zdjęciach Windows i dokleić po ujęciu 7.
- 💻 Mail: film jako osobny załącznik albo link (dysk z dostępem przez link), zgodnie z FAQ.
- Ponowne wygenerowanie: w folderze `film-3d` polecenie `node render.js` (około kilku minut); `node render.js 3 13 25 40` zapisuje tylko klatki kontrolne do `kontrola/`.

## Testy przed prezentacją

Na wszystkich telefonach Tryb demo (30 s) i apka otwarta na ekranie. Komunikat o statusie bliskiego to baner w apce, nie powiadomienie systemowe.

**Test 1 (Kamila szukana, Łukasz rodzina):** wykrycie bez klikania („Widziano przed chwilą”), trzy statusy i „Już wysłane” przy powtórce, „Szukaj w pobliżu” na 10–15 m (zapisać, przy ilu metrach jest żółto i czerwono), ostatni zapis lokalizacji po wyłączeniu Bluetooth u Kamili i powrót do „NA ŻYWO” po włączeniu, mapa, „Sprawdź online”. Przy okazji nagrania ekranu do filmiku i screeny do README.

**Test 2 (Kamila szukana, Łukasz przechodzień, Zuzanna rodzina):** Kamila i Zuzanna na dwóch końcach budynku, Zuzanna nie słyszy Kamili bezpośrednio. Kamila stuka „Potrzebuję pomocy”, Łukasz stoi przy niej 30 s, wyłącza Bluetooth, idzie do Zuzanny i włącza Bluetooth dopiero przy niej. U Zuzanny status z dopiskiem „2 skoki” (Kamila → Łukasz → Zuzanna), pinezka na mapie i „OSTATNI ZAPIS LOKALIZACJI”. Skok to jedno przekazanie między telefonami. Potem scena z kamery do filmiku i próba pokazu z rzutnikiem.

## Odpowiedzi na pytania jury

- **Prywatność?** Hashe zmieniają się co 15 minut, w trybie offline nie ma centralnego serwera, ślady znikają po 48 h, a skrzynka online widzi tylko hashe. Sekret nigdy nie opuszcza telefonu.
- **Dlaczego haszowanie?** Zrobiliśmy je zgodnie z radą mentorów. Obcy nie wiedzą, kogo minęli, i nie połączą sygnałów jednej osoby, więc apka nie nadaje się do śledzenia.
- **A służby?** Nie konkurujemy z policją i PCK. Rodzina może dać im token ratownika z hashami tylko z wybranych 6 godzin.
- **Co, gdy jeden kanał nie działa?** Drabina łączności: telefon–telefon, sam Bluetooth, skrzynka online, kody QR. Każdy szczebel działa bez masztów.
- **Ograniczenia?** W prototypie apka działa na pierwszym planie, bo iOS ogranicza Bluetooth w tle. Do wdrożenia potrzebna jest praca w tle i wersja na Androida (Nearby Connections).
- **Czym różnicie się od Bridgefy i Briar?** Tamte to komunikatory. My odnajdujemy ludzi i chronimy ich tożsamość, a przechodzień nie musi nic robić.
- **Skąd pewność, że to działa?** Testowaliśmy na trzech iPhone’ach w trybie samolotowym: telefon Zuzanny nigdy nie spotkał telefonu Kamili, a mimo to zobaczył jej status „Wszystko w porządku” z dopiskiem „2 skoki”, bo przyniósł go telefon Łukasza. Zrzuty są w `docs/screenshots`. Filmik z testu jest na slajdzie 5. Symulator pokazuje to samo w skali miasta: przechodnie łączą skupiska ludzi w jedną siatkę, a ślad dociera do rodziny w innym skupisku.
- **Telefon na rzutniku ma internet?** Tylko po to, żeby pokazać ekran na rzutniku. Telefon Kamili jest w trybie samolotowym, a wiadomość idzie przez Bluetooth.
- **A GPS w budynku?** Bywa niedokładny o setki metrów, więc apka mówi to wprost. „Szukaj w pobliżu” prowadzi wtedy po sile sygnału Bluetooth, które działa wszędzie.
- **Kto to zainstaluje przed kryzysem?** Ludzie instalują to, czego używają. Na koncertach, juwenaliach, festiwalach, maratonach i w górach sieć pada z przeciążenia albo jej nie ma, a ludzie gubią znajomych i dzieci. Organizator wydarzenia może polecić apkę na bilecie. Tak apka trafia na telefony, zanim przyjdzie blackout.
- **Skąd przykłady na slajdzie 2?** Gaza: NPR, 31.10.2023, 34 godziny bez telefonu i internetu, rodziny dniami nie wiedziały, czy bliscy żyją. Polska: Alert RCB 10.09.2025 dla lubelskiego, podkarpackiego i podlaskiego (drony), syreny w Lublinie 17.09.2026 (Euronews). Nie twierdzimy, że ogłoszono ewakuację, tylko że ludzie dostali alarm i szukali bezpiecznego miejsca.
- **Ile kosztuje wdrożenie?** Apka działa na telefonach, które ludzie już mają. Serwer skrzynki to jedna mała usługa, a cała reszta działa bez infrastruktury.
