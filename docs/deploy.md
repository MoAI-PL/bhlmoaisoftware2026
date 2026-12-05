# Wdrożenie i plan B na pokaz

## Wdrożenie frontu (GitHub Pages)

Każdy push na `main` buduje i publikuje front przez GitHub Actions ([.github/workflows/deploy-pages.yml](../.github/workflows/deploy-pages.yml)), więc wersja online to zawsze aktualny `main`.

- Adres: **https://moai-pl.github.io/bhlmoaisoftware2026/**
- Front łączy się z serwerem na Render (`VITE_API_URL` ustawione w workflow).
- Jednorazowo w repo: **Settings → Pages → Source: GitHub Actions**.

## Wdrożenie serwera (Render)

Konfiguracja jest w [render.yaml](../render.yaml): darmowy plan, region Frankfurt, health check na `/health`.

1. Render → **New → Blueprint** → publiczny adres tego repo. Render sam odczyta `render.yaml`.
   Repo nie jest połączone z kontem GitHub na Render, więc po zmianach w serwerze trzeba kliknąć **Manual Deploy**.
2. Serwer działa pod adresem **https://cyfrowa-tarcza-api.onrender.com** (sprawdzenie: `/health`).
3. Front dostaje ten adres w zmiennej `VITE_API_URL` (przykład w `app/.env.example`).

Darmowy Render usypia serwer po ok. 15 min bez ruchu, a pierwsze zapytanie budzi go przez ok. minutę. Dysk nie jest trwały: każde uśpienie i każdy deploy kasuje bazę SQLite. Telefony poznają to po nowym `dbId` w odpowiedzi `/sync/pull` i same odsyłają serwerowi wszystko, co mają, więc dane wracają przy pierwszej synchronizacji.

**Przed pokazem:** w widoku sztabu (`#sztab`) kliknąć **Reset demo**. Serwer wgrywa scenariusz od nowa, a telefony same czyszczą swoje bazy i pobierają go.

**Budzik:** workflow [keep-awake.yml](../.github/workflows/keep-awake.yml) co 5 min woła `/health`. Harmonogram GitHuba potrafi się spóźnić, więc 10 min przed pokazem ktoś i tak otwiera ręcznie https://cyfrowa-tarcza-api.onrender.com/health.

## Plan B: demo bez internetu na sali

Front i serwer z laptopa, telefony w hotspocie laptopa (albo laptop w hotspocie telefonu).

```bash
npm run demo:lan
```

1. Laptop pokaże adres `Network`, np. `https://172.20.10.2:4443`. Ten adres otwieramy na telefonach.
2. Certyfikat jest samopodpisany, więc przy pierwszym wejściu trzeba raz zaakceptować ostrzeżenie przeglądarki („Zaawansowane → Przejdź do strony”).
3. Front woła serwer przez `/api` z tego samego adresu, więc nie ma problemu mieszanej treści (HTTPS → HTTP) ani blokady adresów lokalnych.

Dlaczego HTTPS: kamera do kurierskich kodów QR i service worker działają tylko w bezpiecznym kontekście. Przy certyfikacie samopodpisanym Chrome może nie zarejestrować service workera, więc w planie B aplikacja działa, dopóki telefon widzi laptopa. Kurier QR nie potrzebuje serwera ani sieci, więc ta część demo działa w każdym scenariuszu.

**Przećwiczyć wcześniej**, nie na scenie: uruchomić `demo:lan`, wejść z obu telefonów, zaakceptować certyfikat, zrobić zgłoszenie i zobaczyć je w `#sztab` na drugim urządzeniu.

