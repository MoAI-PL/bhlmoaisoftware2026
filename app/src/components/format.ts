// Wspólne formatowanie liczb dla panelu i dużych napisów na mapie

export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

export function hops(n: number): string {
  if (n === 0) return 'bezpośrednio';
  if (n === 1) return '1 skok';
  const last = n % 10;
  return last >= 2 && last <= 4 && (n % 100 < 12 || n % 100 > 14) ? `${n} skoki` : `${n} skoków`;
}

// Minuty od początku symulacji, co najmniej 1
export function arrivalMinutes(seconds: number): number {
  return Math.max(1, Math.round(seconds / 60));
}
