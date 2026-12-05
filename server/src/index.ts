import { buildApp } from './app';
import { openDb } from './db';

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';
// Plik bazy; *.sqlite jest w .gitignore. Na hostingu ustaw DB_PATH na trwały dysk.
const DB_PATH = process.env.DB_PATH ?? 'data/cyfrowa-tarcza.sqlite';

const db = openDb(DB_PATH);
const app = await buildApp(db, { logger: true });

try {
  await app.listen({ port: PORT, host: HOST });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
