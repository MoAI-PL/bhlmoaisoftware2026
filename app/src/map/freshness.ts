// „Świeżość” danych punktu: jak dawno ktoś sprawdził go na miejscu (Resource.checkedAt).
// Przy blackoucie stara informacja bywa groźniejsza niż brak informacji,
// więc pokazujemy ją zawsze: w tekście i w wyglądzie pinezki.

export type FreshnessLevel = 'fresh' | 'aging' | 'stale';

/** Progi w minutach: do 30 min świeże, do 2 h starzejące się, potem nieaktualne. */
export const FRESH_MAX_MIN = 30;
export const AGING_MAX_MIN = 120;

export interface Freshness {
  level: FreshnessLevel;
  minutes: number;
  /** np. „sprawdzone 12 min temu”, „sprawdzone 3 h temu” */
  label: string;
}

export function freshness(checkedAt: number, now: number): Freshness {
  const minutes = Math.max(0, Math.floor((now - checkedAt) / 60_000));
  const level: FreshnessLevel =
    minutes <= FRESH_MAX_MIN ? 'fresh' : minutes <= AGING_MAX_MIN ? 'aging' : 'stale';
  return { level, minutes, label: checkedLabel(minutes) };
}

function checkedLabel(minutes: number): string {
  if (minutes < 1) return 'sprawdzone przed chwilą';
  if (minutes < 60) return `sprawdzone ${minutes} min temu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `sprawdzone ${hours} h temu`;
  return `sprawdzone ${Math.floor(hours / 24)} dni temu`;
}
