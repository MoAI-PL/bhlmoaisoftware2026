import { seedEvents } from '@moai/shared';
import { db } from './db';
import { applyRemoteEvents } from './local';

/**
 * Pierwsze uruchomienie bez sieci: wgrywa scenariusz demo do bazy lokalnej,
 * żeby mapa nie była pusta. Id zdarzeń scenariusza są stałe, więc gdy te same
 * dane przyjdą potem z serwera, nic się nie zdubluje.
 */
export async function ensureDemoData(): Promise<void> {
  if ((await db.resource.count()) > 0) return;
  await applyRemoteEvents(seedEvents());
}
