/** Polska odmiana: plural(5, 'zgłoszenie', 'zgłoszenia', 'zgłoszeń') → „5 zgłoszeń”. */
export function plural(n: number, one: string, few: string, many: string): string {
  const lastTwo = n % 100;
  const last = n % 10;
  const word = n === 1 ? one : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
  return `${n} ${word}`;
}
