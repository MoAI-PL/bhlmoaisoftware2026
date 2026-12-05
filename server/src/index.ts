import { createApp } from './app.ts';
import { SightingDb } from './db.ts';

const PORT = Number(process.env.PORT ?? 3000);
const DB_PATH = process.env.DB_PATH ?? 'data/odnalezieni.db';
const PRUNE_EVERY_MS = 10 * 60 * 1000;

const db = new SightingDb(DB_PATH);
const nowSeconds = () => Math.floor(Date.now() / 1000);

// wpisy znikają po 48 h, tak jak w telefonach
db.prune(nowSeconds());
setInterval(() => db.prune(nowSeconds()), PRUNE_EVERY_MS).unref();

createApp({ db }).listen(PORT, () => {
  console.log(`skrzynka śladów nasłuchuje na porcie ${PORT}, baza: ${DB_PATH}`);
});
