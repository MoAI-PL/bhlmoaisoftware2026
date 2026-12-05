import { useMemo } from 'react';
import { silentCells, type SilentCell, type Signal } from '@moai/shared';
import { useEntities } from '../db/hooks';
import { useNow } from '../useNow';

/** Kwadraty mapy, z których ludzie przestali się odzywać (mapa ciszy). */
export function useSilence(): SilentCell[] {
  const reports = useEntities('report');
  const checkins = useEntities('checkin');
  const votes = useEntities('vote');
  const resources = useEntities('resource');
  const now = useNow(60_000);

  return useMemo(() => {
    const signals: Signal[] = [
      ...(reports ?? []).map((r) => ({ location: r.location, at: r.createdAt, people: r.people })),
      ...(checkins ?? []).flatMap((c) => (c.location ? [{ location: c.location, at: c.createdAt, people: c.people }] : [])),
      ...(votes ?? []).flatMap((v) => (v.location ? [{ location: v.location, at: v.createdAt, people: 1 }] : [])),
      ...(resources ?? []).map((r) => ({ location: r.location, at: r.checkedAt, people: 0 })),
    ];
    return silentCells(signals, now);
  }, [reports, checkins, votes, resources, now]);
}

export function silenceLabel(cell: SilentCell, now = Date.now()): string {
  const minutes = Math.round((now - cell.lastSignal) / 60_000);
  const since = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `Cisza od ${since}, wcześniej odzywało się tu ${cell.people} os.`;
}
