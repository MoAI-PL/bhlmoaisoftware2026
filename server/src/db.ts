import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Otwiera bazę SQLite (wbudowany moduł node:sqlite, bez kompilacji natywnej)
 * i zakłada tabele, jeśli ich nie ma.
 *
 * - `events` — dziennik zdarzeń. To jest źródło prawdy. `seq` rośnie
 *   z każdym nowym zdarzeniem i służy klientom jako kursor przy pull.
 * - `state` — aktualny stan encji po zastosowaniu LWW per pole.
 *   Wygodny podgląd (GET /state, reset demo), zawsze da się go odtworzyć z dziennika.
 */
export function openDb(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);

  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS events (
      seq         INTEGER PRIMARY KEY AUTOINCREMENT,
      id          TEXT NOT NULL UNIQUE,   -- UUID zdarzenia, klucz idempotencji
      entity      TEXT NOT NULL,
      entity_id   TEXT NOT NULL,
      op          TEXT NOT NULL,
      fields      TEXT NOT NULL,          -- JSON
      hlc         TEXT NOT NULL,
      base        TEXT,                   -- JSON albo NULL
      device_id   TEXT NOT NULL,
      channel     TEXT NOT NULL,
      received_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS state (
      entity     TEXT NOT NULL,
      entity_id  TEXT NOT NULL,
      data       TEXT NOT NULL,           -- JSON: wartości pól
      field_hlc  TEXT NOT NULL,           -- JSON: HLC ostatniej zmiany każdego pola
      PRIMARY KEY (entity, entity_id)
    );
  `);

  return db;
}
