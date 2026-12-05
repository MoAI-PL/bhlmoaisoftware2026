import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// events: dziennik zdarzeń, źródło prawdy; seq to kursor dla /sync/pull.
// state: bieżący stan encji po LWW, da się go zawsze odtworzyć z dziennika.
export function openDb(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);

  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS events (
      seq         INTEGER PRIMARY KEY AUTOINCREMENT,
      id          TEXT NOT NULL UNIQUE,
      entity      TEXT NOT NULL,
      entity_id   TEXT NOT NULL,
      op          TEXT NOT NULL,
      fields      TEXT NOT NULL,
      hlc         TEXT NOT NULL,
      base        TEXT,
      device_id   TEXT NOT NULL,
      channel     TEXT NOT NULL,
      received_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS state (
      entity    TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      data      TEXT NOT NULL,
      field_hlc TEXT NOT NULL,
      PRIMARY KEY (entity, entity_id)
    );
  `);

  return db;
}
