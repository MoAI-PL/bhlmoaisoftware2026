import type { ReportCategory, SyncEvent } from '@moai/shared';

// Przykładowe zgłoszenia do wysłania kurierem, dopóki nie ma outboxa (T30b podmieni to na prawdziwe dane).
const SAMPLES: { category: ReportCategory; people: number; vulnerable: boolean; note: string; lat: number; lng: number }[] = [
  { category: 'water', people: 12, vulnerable: true, note: 'Brak wody od rana, starsza osoba na 4. piętrze', lat: 52.2571, lng: 21.0372 },
  { category: 'medical', people: 1, vulnerable: true, note: 'Koncentrator tlenu bez prądu', lat: 52.2539, lng: 21.0318 },
  { category: 'blocked_road', people: 0, vulnerable: false, note: 'Drzewo na jezdni, Targowa przy Ząbkowskiej', lat: 52.2512, lng: 21.0391 },
];

export function demoEvents(deviceId: string): SyncEvent[] {
  const now = Date.now();
  return SAMPLES.map((s, i) => {
    const id = crypto.randomUUID();
    return {
      id: crypto.randomUUID(),
      entity: 'report',
      entityId: id,
      op: 'create',
      fields: {
        id,
        category: s.category,
        location: { lat: s.lat, lng: s.lng },
        people: s.people,
        vulnerable: s.vulnerable,
        note: s.note,
        reporterId: deviceId,
        createdAt: now - (i + 1) * 60_000,
        channel: 'qr',
        incidentId: null,
      },
      hlc: `${now}-${String(i).padStart(4, '0')}-${deviceId}`,
      deviceId,
      channel: 'qr',
    };
  });
}
