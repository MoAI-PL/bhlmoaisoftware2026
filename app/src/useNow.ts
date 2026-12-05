import { useEffect, useState } from 'react';

/** Aktualny czas odświeżany co `intervalMs`, np. dla „sprawdzone 12 min temu”. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
