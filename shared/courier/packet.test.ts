import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SyncEvent } from '../types';
import { encodePacket, encodeReceipt, FrameCollector, parseReceipt } from './packet';

function reportEvent(n: number): SyncEvent {
  return {
    id: `evt-${n}`,
    entity: 'report',
    entityId: `rep-${n}`,
    op: 'create',
    fields: {
      id: `rep-${n}`,
      category: 'water',
      location: { lat: 52.2555 + n / 1000, lng: 21.0345 },
      people: 12,
      vulnerable: true,
      note: 'Brak wody od rana, w budynku starsza osoba',
      reporterId: 'dev-a',
      createdAt: 1764936000000 + n,
      channel: 'qr',
      incidentId: null,
    },
    hlc: `1764936000000-000${n}-dev-a`,
    deviceId: 'dev-a',
    channel: 'qr',
  };
}

const events = [1, 2, 3, 4, 5].map(reportEvent);

test('paczka przechodzi przez kody QR bez zmian', () => {
  const packet = encodePacket(events, 120);
  assert.ok(packet.frames.length > 1);

  const collector = new FrameCollector();
  for (const frame of packet.frames) collector.add(frame);

  assert.ok(collector.done);
  assert.deepEqual(collector.result().events, events);
  assert.equal(collector.result().id, packet.id);
});

test('kompresja zmniejsza rozmiar względem JSON', () => {
  const packet = encodePacket(events);
  assert.ok(packet.bytes < packet.jsonBytes / 2, `${packet.bytes} B vs ${packet.jsonBytes} B JSON`);
});

test('kolejność skanowania i powtórzenia nie mają znaczenia', () => {
  const { frames } = encodePacket(events, 80);
  const collector = new FrameCollector();

  assert.equal(collector.add(frames[2]), true);
  assert.equal(collector.add(frames[2]), false);
  for (const frame of [...frames].reverse()) collector.add(frame);

  assert.deepEqual(collector.result().events, events);
});

test('brakujące kawałki są widoczne w stanie', () => {
  const { frames } = encodePacket(events, 80);
  const collector = new FrameCollector();
  collector.add(frames[0]);

  assert.equal(collector.done, false);
  assert.deepEqual(collector.state.missing, frames.slice(1).map((_, i) => i + 1));
  assert.throws(() => collector.result());
});

test('obce kody QR są ignorowane', () => {
  const collector = new FrameCollector();
  assert.equal(collector.add('https://example.com'), false);
  assert.equal(collector.add('CT1|abc|5|3|xyz'), false);
  assert.equal(collector.state.total, 0);
});

test('kod z nowej paczki zaczyna zbieranie od nowa', () => {
  const first = encodePacket(events.slice(0, 2), 80);
  const second = encodePacket(events.slice(2), 80);
  const collector = new FrameCollector();

  collector.add(first.frames[0]);
  for (const frame of second.frames) collector.add(frame);

  assert.deepEqual(collector.result().events, events.slice(2));
});

test('potwierdzenie doręczenia przechodzi w obie strony', () => {
  const receipt = { packetId: 'abc123', count: 5, receiver: 'Sztab Praga' };
  assert.deepEqual(parseReceipt(encodeReceipt(receipt)), receipt);
});

test('kod paczki nie jest brany za potwierdzenie', () => {
  const { frames } = encodePacket(events);
  assert.equal(parseReceipt(frames[0]), null);
  assert.equal(parseReceipt('CTR1|abc|dużo|Sztab'), null);
});
