import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SyncEvent } from '../types';
import { mergeFields, type MergeState } from './merge';

const hlc = (ms: number, device: string) => `${String(ms).padStart(13, '0')}-0000-${device}`;

let n = 0;
function update(ms: number, device: string, fields: Record<string, unknown>, base?: Record<string, string>): SyncEvent {
  n += 1;
  return {
    id: `ev-${n}`,
    entity: 'resource',
    entityId: 'agregat-1',
    op: 'update',
    fields,
    hlc: hlc(ms, device),
    ...(base ? { base } : {}),
    deviceId: device,
    channel: 'online',
  };
}

// agregat utworzony przez sztab o czasie 1000
const start: MergeState = {
  data: { level: 80, status: 'available', note: '' },
  fieldHlc: { level: hlc(1000, 'hq'), status: hlc(1000, 'hq'), note: hlc(1000, 'hq') },
};

test('LWW: nowsza zmiana wygrywa niezależnie od kolejności', () => {
  const a = update(2000, 'devA', { note: 'A' }, { note: hlc(1000, 'hq') });
  const b = update(3000, 'devB', { note: 'B' }, { note: hlc(1000, 'hq') });
  const ab = mergeFields(mergeFields(start, a).state, b).state;
  const ba = mergeFields(mergeFields(start, b).state, a).state;
  assert.equal(ab.data.note, 'B');
  assert.deepEqual(ab, ba);
});

test('różne pola tej samej encji nie kasują się nawzajem', () => {
  const a = update(2000, 'devA', { note: 'kolejka' });
  const b = update(1500, 'devB', { level: 60 });
  const s = mergeFields(mergeFields(start, a).state, b).state;
  assert.equal(s.data.note, 'kolejka');
  assert.equal(s.data.level, 60);
});

test('równoległa zmiana pola krytycznego to konflikt, LWW tymczasowo', () => {
  const mine = update(2000, 'devA', { level: 40 }, { level: hlc(1000, 'hq') });
  const theirs = update(2500, 'devB', { level: 70 }, { level: hlc(1000, 'hq') });
  const afterMine = mergeFields(start, mine).state;
  const res = mergeFields(afterMine, theirs);

  assert.equal(res.conflicts.length, 1);
  assert.equal(res.conflicts[0].field, 'level');
  assert.deepEqual(res.conflicts[0].local.value, 40);
  assert.deepEqual(res.conflicts[0].remote.value, 70);
  assert.equal(res.state.data.level, 70);
});

test('zmiana na bazie naszej wersji to nie konflikt', () => {
  const mine = update(2000, 'devA', { level: 40 }, { level: hlc(1000, 'hq') });
  const afterMine = mergeFields(start, mine).state;
  const followUp = update(3000, 'devB', { level: 30 }, { level: mine.hlc });
  assert.equal(mergeFields(afterMine, followUp).conflicts.length, 0);
});

test('ta sama wartość z dwóch stron to nie konflikt', () => {
  const mine = update(2000, 'devA', { status: 'limited' }, { status: hlc(1000, 'hq') });
  const theirs = update(2500, 'devB', { status: 'limited' }, { status: hlc(1000, 'hq') });
  assert.equal(mergeFields(mergeFields(start, mine).state, theirs).conflicts.length, 0);
});

test('zwykłe pole zmienione równolegle nie jest konfliktem', () => {
  const mine = update(2000, 'devA', { note: 'A' }, { note: hlc(1000, 'hq') });
  const theirs = update(2500, 'devB', { note: 'B' }, { note: hlc(1000, 'hq') });
  assert.equal(mergeFields(mergeFields(start, mine).state, theirs).conflicts.length, 0);
});
