import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { seedEvents, type DemoResetResponse } from '@moai/shared';
import { pushEvents } from './sync';

// „Reset demo” (T42): czyści dziennik i wgrywa scenariusz od nowa. Nowe dbId
// razem z resetAt mówi telefonom, żeby też wyczyściły swoje bazy.
export function resetDemo(db: DatabaseSync, now = Date.now()): DemoResetResponse {
  const dbId = randomUUID();

  db.exec('BEGIN');
  try {
    db.exec("DELETE FROM events; DELETE FROM state; DELETE FROM sqlite_sequence WHERE name = 'events';");
    const setMeta = db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)');
    setMeta.run('dbId', dbId);
    setMeta.run('resetAt', String(now));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const { accepted } = pushEvents(db, seedEvents(now));
  return { dbId, events: accepted.length };
}
