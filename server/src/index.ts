import Fastify from 'fastify';
import cors from '@fastify/cors';
import type { HealthResponse } from '@moai/shared';

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';

const app = Fastify({ logger: true });

// Front w trybie dev idzie przez proxy Vite, ale po deployu (T40/T41) to osobne domeny.
await app.register(cors, { origin: true });

app.get('/health', async (): Promise<HealthResponse> => ({
  ok: true,
  serverTime: Date.now(),
}));

try {
  await app.listen({ port: PORT, host: HOST });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
