// Kształt odpowiedzi endpointów HTTP serwera (poza sync, który opisuje types.ts).

/** Odpowiedź GET /health — front sprawdza nią, czy serwer żyje. */
export interface HealthResponse {
  ok: boolean;
  /** Czas serwera w ms od epoki (przyda się do porównania zegarów przy sync). */
  serverTime: number;
}
