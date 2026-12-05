// Odpowiedzi endpointów serwera spoza sync (sync jest w types.ts).
import type { Id, Millis } from './types';

export interface HealthResponse {
  ok: boolean;
  serverTime: Millis;
}

/** POST /demo/reset */
export interface DemoResetResponse {
  dbId: Id;
  /** ile zdarzeń scenariusza wgrano */
  events: number;
}
