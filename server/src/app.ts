import Fastify from 'fastify';
import cors from '@fastify/cors';
import type { DatabaseSync } from 'node:sqlite';
import {
  PACKED_TYPE,
  packBody,
  unpackBody,
  type DemoResetResponse,
  type HealthResponse,
  type PullResponse,
  type PushRequest,
  type PushResponse,
} from '@moai/shared';
import { resetDemo } from './demo';
import {
  DEFAULT_PULL_LIMIT,
  MAX_PULL_LIMIT,
  MAX_PUSH_EVENTS,
  currentCursor,
  pullEvents,
  pushEvents,
  readState,
} from './sync';

// Osobno od index.ts, żeby testy mogły wołać serwer bez nasłuchu na porcie.
export async function buildApp(db: DatabaseSync, opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? false });

  // Po deployu front i API są na różnych domenach.
  await app.register(cors, { origin: true });

  // Paczki MessagePack + deflate od telefonów (T19). JSON działa dalej.
  app.addContentTypeParser(PACKED_TYPE, { parseAs: 'buffer' }, (_req, body, done) => {
    try {
      done(null, unpackBody(body as Buffer));
    } catch {
      done(Object.assign(new Error('Nieczytelna paczka'), { statusCode: 400 }), undefined);
    }
  });

  // Odpowiedź w formacie, o który prosi telefon (nagłówek Accept). Błędy zostają w JSON.
  app.addHook('onSend', async (req, reply, payload) => {
    const isJson = String(reply.getHeader('content-type') ?? '').startsWith('application/json');
    if (!req.headers.accept?.includes(PACKED_TYPE) || !isJson || reply.statusCode >= 400) return payload;
    reply.type(PACKED_TYPE);
    return Buffer.from(packBody(JSON.parse(payload as string)));
  });

  app.get('/health', async (): Promise<HealthResponse> => ({
    ok: true,
    serverTime: Date.now(),
  }));

  app.post<{ Body: PushRequest }>('/sync/push', async (req, reply): Promise<PushResponse | void> => {
    const events = req.body?.events;
    if (!Array.isArray(events)) {
      return reply.code(400).send({ error: 'Oczekiwano { deviceId, events: [] }' });
    }
    if (events.length > MAX_PUSH_EVENTS) {
      return reply.code(413).send({ error: `Maksymalnie ${MAX_PUSH_EVENTS} zdarzeń w jednej paczce` });
    }
    return pushEvents(db, events);
  });

  app.get<{ Querystring: { since?: string; limit?: string } }>(
    '/sync/pull',
    async (req, reply): Promise<PullResponse | void> => {
      const since = Number(req.query.since ?? 0);
      const limit = Number(req.query.limit ?? DEFAULT_PULL_LIMIT);
      if (!Number.isInteger(since) || since < 0 || !Number.isInteger(limit) || limit < 1) {
        return reply.code(400).send({ error: 'since i limit muszą być nieujemnymi liczbami całkowitymi' });
      }
      return pullEvents(db, since, Math.min(limit, MAX_PULL_LIMIT));
    },
  );

  app.get('/state', async () => ({ cursor: currentCursor(db), ...readState(db) }));

  // Bez logowania, bo to serwer do pokazu. W prawdziwym wdrożeniu tylko dla sztabu.
  app.post('/demo/reset', async (): Promise<DemoResetResponse> => resetDemo(db));

  return app;
}
