// Jak dawno ktoś sprawdził punkt na miejscu (Resource.checkedAt).

export type FreshnessLevel = 'fresh' | 'aging' | 'stale';

export const FRESH_MAX_MIN = 30;
export const AGING_MAX_MIN = 120;

export interface Freshness {
  level: FreshnessLevel;
  minutes: number;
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
