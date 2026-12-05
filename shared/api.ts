// Odpowiedzi endpointów serwera spoza sync (sync jest w types.ts).
import type { Millis } from './types';

export interface HealthResponse {
  ok: boolean;
  serverTime: Millis;
}
