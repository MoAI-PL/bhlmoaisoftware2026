# Problem, który rozwiązujemy

**Gdy w kryzysie padają prąd i sieć komórkowa, mieszkaniec nie ma jak przekazać sztabowi, czego potrzebuje, a sztab nie wie, gdzie jest najgorzej.** Komunikaty płyną tylko od państwa do ludzi. Informacja w drugą stronę ginie albo trafia do przypadkowej grupy na Facebooku.

## Co pokazują prawdziwe zdarzenia

**Powódź, wrzesień 2024, Kotlina Kłodzka.** Według operatorów Play i Orange nie działała około połowa stacji bazowych w regionie, bo zabrakło prądu, a woda zalała urządzenia i przerwała światłowody ([PAP](https://www.pap.pl/aktualnosci/operatorzy-telefonii-komorkowej-czesc-stacji-bazowych-w-kotlinie-klodzkiej-nie-dziala-0), [android.com.pl](https://android.com.pl/tech/812934-powodz-operatorzy-awarie/)). Mieszkańcy Stronia Śląskiego przez lokalną grupę na Facebooku ustalali, w której miejscowości jest zasięg, i szukali bliskich. Nie było listy ewakuowanych, więc nie wiadomo było, kto jest bezpieczny, a kto potrzebuje pomocy ([OKO.press](https://oko.press/powodz-odciela-male-miejscowosci-od-swiata)). Burmistrz Kłodzka o powodzi dowiedział się od dziennikarki ([OKO.press](https://oko.press/dlaczego-burmistrz-klodzka-o-powodzi-dowiedzial-sie-od-dziennikarki)). NIK oceniła działania MSWiA przy tej powodzi jako częściowo nieprawidłowe, m.in. przez ograniczony dostęp RCB do informacji ([NIK, kontrola P/25/507](https://www.nik.gov.pl/kontrole/wyniki-kontroli-nik/pobierz,lop~d_25_507_202511281209331764328173~id0~01,typ,kj.pdf)).

**Blackout w Hiszpanii i Portugalii, 28 kwietnia 2025.** W szczycie awarii ponad połowa użytkowników sieci komórkowych w dużej części Hiszpanii nie miała żadnego sygnału. Stacje gasły jedna po drugiej, w miarę jak rozładowywały się baterie zapasowe ([GSMA](https://www.gsma.com/get-involved/gsma-membership/gsma_resources/how-spains-mobile-networks-performed-during-the-iberian-grid-collapse/), [IEEE ComSoc](https://techblog.comsoc.org/2025/05/20/espana-hit-with-major-telecom-blackout-after-power-outage-april-28th/)).

**Huragan Helene, wrzesień 2024, Karolina Północna.** Według raportów FCC pierwszego dnia nie działało około 74% stacji bazowych w strefie klęski, a po tygodniu wciąż ponad 20% ([Benton Institute](https://benton.org/blog/road-recovery-western-north-carolina), [NBC News](https://www.nbcnews.com/tech/internet/internet-phone-outages-cut-hurricane-helene-victims-world-rcna173324)).

Wniosek: zasięg nie znika w całym kraju, tylko punktowo. Są „wyspy” bez sieci, a kawałek dalej sieć działa. Ludzie sami to odkrywają i przenoszą informacje pieszo albo przez znajomych, tylko bez żadnego systemu.

## Czego nie robią obecne rozwiązania

| Rozwiązanie | Co robi | Czego brakuje |
|---|---|---|
| Alert RCB | ostrzega mieszkańców | działa w jedną stronę, mieszkaniec nic nie odpowie |
| 112 | przyjmuje zgłoszenia ratunkowe | wymaga zasięgu; służy do zagrożeń życia, a nie np. do „brak wody w bloku” |
| grupy na Facebooku i komunikatory | szybko mobilizują ludzi | potrzebują internetu, mieszają się z dezinformacją ([Demagog](https://demagog.org.pl/analizy_i_raporty/powodziowa-dezinformacja-jak-zwalczano-falszywe-doniesienia-i-teorie/)), duplikaty, brak potwierdzenia, że ktoś przeczytał |
| aplikacje mesh (np. Bridgefy) | działają bez sieci przez Bluetooth | łączą tylko osoby w zasięgu Bluetooth z tą samą aplikacją; badacze z Royal Holloway wykazali m.in. brak uwierzytelnienia i możliwość podszywania się ([USENIX 2022](https://www.usenix.org/conference/usenixsecurity22/presentation/albrecht)) |

## Co robimy inaczej

Jedno zdanie: **zgłoszenie mieszkańca dociera do sztabu także bez sieci, a mieszkaniec wie, że dotarło.**

- **Drabina łączności.** Aplikacja sama wybiera kanał: internet, słabe łącze, SMS, a gdy nie ma nic, kurier z kodami QR. Kurier to dowolna osoba, która idzie tam, gdzie jest zasięg albo sztab.
- **Potwierdzenie doręczenia.** Sztab odsyła kod potwierdzenia, więc nadawca wie, że jego zgłoszenie nie zginęło. Grupy na Facebooku tego nie dają.
- **Porządek zamiast chaosu.** Zgłoszenia z tego samego miejsca łączą się w jeden incydent, a sztab widzi jego wiarygodność z rozpiską (ile osób zgłosiło, ile potwierdziło, czy nadawca był już zaprzeczany). To odpowiedź na dezinformację.
- **Działa na tym, co ludzie już mają.** To strona w przeglądarce instalowana jak aplikacja, z mapą zapisaną w telefonie. Nie trzeba niczego pobierać ze sklepu w trakcie kryzysu.

Szczegóły scenariusza pokazu: [scenario.md](scenario.md).
