# Odnalezieni

**Siatka telefonów, która odnajduje ludzi bez internetu.**

Projekt drużyny Moai Software (Kamila Bąk, Zuzanna Marciniak, Łukasz Konieczny) na 12. BEST Hacking League, zadanie „Cyfrowa Tarcza”.

W blackoucie, powodzi albo przy ewakuacji sieć komórkowa pada, a rodziny się rozdzielają. Każdy telefon z aplikacją nadaje po Bluetooth zahaszowany identyfikator, który zmienia się co 15 minut. Telefony w pobliżu zapisują „widziałem” z pozycją GPS i podają to dalej, aż ślad dotrze do rodziny, która zna sekret osoby. Obcy widzą tylko losowe bajty.

## Struktura

| Katalog | Co jest w środku |
|---|---|
| `ios/` | apka iOS (Swift, XcodeGen), budowana w GitHub Actions |
| `app/` | webowy symulator siatki (Vite, React, Leaflet) |
| `shared/` | wzorcowa implementacja protokołu w TypeScript z testami i wektorami |
| `server/` | skrzynka śladów online, zna tylko hashe |
| `docs/` | opis protokołu i materiały do prezentacji |

Postęp prac: [`TASKS.md`](TASKS.md). Pełny opis, technologie i licencje pojawią się tu w zadaniu O18.

## Licencja

MIT
