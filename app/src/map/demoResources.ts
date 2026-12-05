// TYMCZASOWE dane do podglądu mapy (T15), dopóki nie ma bazy lokalnej (T11)
// i pełnych danych scenariusza (T06). Po T11 mapa dostaje zasoby z Dexie.
import type { Resource } from '@moai/shared';

const min = 60_000;

export function demoResources(now = Date.now()): Resource[] {
  const r = (
    id: string,
    category: Resource['category'],
    name: string,
    lat: number,
    lng: number,
    status: Resource['status'],
    checkedMinAgo: number,
    extra: Partial<Resource> = {},
  ): Resource => ({
    id,
    category,
    name,
    location: { lat, lng },
    status,
    level: null,
    capacity: null,
    note: '',
    checkedAt: now - checkedMinAgo * min,
    updatedBy: 'demo',
    ...extra,
  });

  return [
    r('demo-w1', 'water', 'Beczkowóz – pl. Hallera', 52.2612, 21.0368, 'available', 8, { level: 70 }),
    r('demo-w2', 'water', 'Punkt wody – ul. Ząbkowska', 52.2519, 21.0418, 'limited', 45, { level: 15, note: 'Kolejka ok. 40 osób' }),
    r('demo-g1', 'generator', 'Agregat – Dworzec Wileński', 52.2546, 21.0352, 'available', 3, { level: 40 }),
    r('demo-c1', 'charging', 'Ładowanie telefonów – Bazar Różyckiego', 52.2508, 21.0392, 'available', 20),
    r('demo-p1', 'pharmacy', 'Apteka – ul. Targowa', 52.2531, 21.0383, 'unavailable', 190, { note: 'Zamknięta, brak prądu' }),
    r('demo-s1', 'shelter', 'Punkt ciepła – szkoła przy ul. Otwockiej', 52.2589, 21.0425, 'available', 12, { capacity: 120 }),
    r('demo-h1', 'hospital', 'Szpital Praski – izba przyjęć', 52.2487, 21.0322, 'limited', 25, { level: 55, note: 'Działa na agregacie' }),
    r('demo-f1', 'food', 'Wydawanie posiłków – parafia św. Floriana', 52.2524, 21.0336, 'unknown', 300),
  ];
}
