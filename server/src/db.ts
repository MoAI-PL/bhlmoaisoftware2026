import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Sighting } from '../../shared/src/index.ts';

export const LOOKUP_RESULT_LIMIT = 1000;

interface Row {
  id: string;
  beacon_id_hex: string;
  seen_at: number;
  lat: number;
  lon: number;
  accuracy_m: number;
  rssi: number;
  hops: number;
  expires_at: number;
  status: string | null;
}

// Skrzynka trzyma wyłącznie wpisy z protokołu: hash, czas, pozycję i skoki. Żadnych imion ani urządzeń.
export class SightingDb {
  private db: DatabaseSync;

  constructor(path = ':memory:') {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS sightings (
        id TEXT PRIMARY KEY,
        beacon_id_hex TEXT NOT NULL,
        seen_at INTEGER NOT NULL,
        lat REAL NOT NULL,
        lon REAL NOT NULL,
        accuracy_m REAL NOT NULL,
        rssi REAL NOT NULL,
        hops INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sightings_beacon ON sightings (beacon_id_hex);
      CREATE INDEX IF NOT EXISTS sightings_expires ON sightings (expires_at);
    `);
    // status doszedł później: starsza baza dostaje kolumnę przy starcie
    const columns = this.db.prepare('PRAGMA table_info(sightings)').all() as { name: string }[];
    if (!columns.some((c) => c.name === 'status')) this.db.exec('ALTER TABLE sightings ADD COLUMN status TEXT');
  }

  // Zwraca, ile wpisów doszło albo się poprawiło (mniej skoków niż zapisany)
  save(sightings: Sighting[]): number {
    const insert = this.db.prepare(`
      INSERT INTO sightings (id, beacon_id_hex, seen_at, lat, lon, accuracy_m, rssi, hops, expires_at, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET
        beacon_id_hex = excluded.beacon_id_hex, seen_at = excluded.seen_at, lat = excluded.lat,
        lon = excluded.lon, accuracy_m = excluded.accuracy_m, rssi = excluded.rssi,
        hops = excluded.hops, expires_at = excluded.expires_at, status = excluded.status
      WHERE excluded.hops < sightings.hops
    `);
    let changed = 0;
    this.db.exec('BEGIN');
    try {
      for (const s of sightings) {
        const r = insert.run(s.id, s.beaconIdHex, s.seenAt, s.lat, s.lon, s.accuracyM, s.rssi, s.hops, s.expiresAt, s.status ?? null);
        changed += Number(r.changes);
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    return changed;
  }

  lookup(beaconIds: string[], nowSeconds: number): Sighting[] {
    if (beaconIds.length === 0) return [];
    // przez tabelę tymczasową, bo SQLite ogranicza liczbę parametrów w IN (...)
    this.db.exec('CREATE TEMP TABLE IF NOT EXISTS wanted (beacon_id_hex TEXT PRIMARY KEY)');
    this.db.exec('DELETE FROM wanted');
    const add = this.db.prepare('INSERT OR IGNORE INTO wanted VALUES (?)');
    this.db.exec('BEGIN');
    for (const id of beaconIds) add.run(id);
    this.db.exec('COMMIT');

    const rows = this.db
      .prepare(
        `SELECT s.* FROM sightings s JOIN wanted w ON w.beacon_id_hex = s.beacon_id_hex
         WHERE s.expires_at > ? ORDER BY s.seen_at DESC LIMIT ?`,
      )
      .all(nowSeconds, LOOKUP_RESULT_LIMIT) as unknown as Row[];
    return rows.map(fromRow);
  }

  prune(nowSeconds: number): number {
    return Number(this.db.prepare('DELETE FROM sightings WHERE expires_at <= ?').run(nowSeconds).changes);
  }

  count(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM sightings').get() as { n: number }).n;
  }

  close(): void {
    this.db.close();
  }
}

function fromRow(r: Row): Sighting {
  return {
    id: r.id,
    beaconIdHex: r.beacon_id_hex,
    seenAt: r.seen_at,
    lat: r.lat,
    lon: r.lon,
    accuracyM: r.accuracy_m,
    rssi: r.rssi,
    hops: r.hops,
    expiresAt: r.expires_at,
    ...(r.status ? { status: r.status as Sighting['status'] } : {}),
  };
}
