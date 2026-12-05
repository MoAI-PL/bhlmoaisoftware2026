import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { isHex, sightingProblem } from '../../shared/src/index.ts';
import type { Sighting } from '../../shared/src/index.ts';
import type { SightingDb } from './db.ts';

export const MAX_BODY_BYTES = 1024 * 1024;
export const MAX_UPLOAD = 1000;
export const MAX_LOOKUP_IDS = 6000;

export interface AppOptions {
  db: SightingDb;
  now?: () => number;
}

class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function createApp({ db, now = () => Math.floor(Date.now() / 1000) }: AppOptions): Server {
  return createServer((req, res) => {
    handle(req, res, db, now).catch((err: unknown) => {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      send(res, status, { error: err instanceof HttpError ? err.message : 'błąd serwera' });
    });
  });
}

async function handle(req: IncomingMessage, res: ServerResponse, db: SightingDb, now: () => number) {
  const path = (req.url ?? '/').split('?')[0];

  // apka i ewentualnie strona z symulatorem łączą się z innej domeny
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return send(res, 204, null);

  if (req.method === 'GET' && path === '/') {
    return send(res, 200, { ok: true, service: 'odnalezieni-skrzynka', sightings: db.count() });
  }

  if (req.method === 'POST' && path === '/sightings') {
    const body = await readJson(req);
    const list = (body as { sightings?: unknown }).sightings;
    if (!Array.isArray(list)) throw new HttpError(400, 'brak tablicy sightings');
    if (list.length > MAX_UPLOAD) throw new HttpError(413, `maks. ${MAX_UPLOAD} wpisów naraz`);

    const t = now();
    const valid: Sighting[] = [];
    let rejected = 0;
    for (const item of list) {
      if (sightingProblem(item, t) === null) valid.push(item as Sighting);
      else rejected++;
    }
    const saved = db.save(valid);
    return send(res, 200, { saved, duplicates: valid.length - saved, rejected });
  }

  if (req.method === 'POST' && path === '/lookup') {
    const body = await readJson(req);
    const ids = (body as { beaconIds?: unknown }).beaconIds;
    if (!Array.isArray(ids)) throw new HttpError(400, 'brak tablicy beaconIds');
    if (ids.length > MAX_LOOKUP_IDS) throw new HttpError(413, `maks. ${MAX_LOOKUP_IDS} hashy naraz`);
    if (!ids.every((id) => isHex(id, 28))) throw new HttpError(400, 'zły format beaconIds');
    return send(res, 200, { sightings: db.lookup(ids as string[], now()) });
  }

  throw new HttpError(404, 'nie ma takiego adresu');
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'za duże żądanie');
    chunks.push(chunk as Buffer);
  }
  try {
    const data: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof data !== 'object' || data === null) throw new Error();
    return data;
  } catch {
    throw new HttpError(400, 'niepoprawny JSON');
  }
}

function send(res: ServerResponse, status: number, body: unknown) {
  if (body === null) {
    res.writeHead(status).end();
    return;
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
}
