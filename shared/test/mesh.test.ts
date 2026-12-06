// Test wymiany bez telefonów: kilka „telefonów” w pamięci, wiadomości z opóźnieniem.
// Phone odtwarza zasady z ios/Odnalezieni/Mesh/MeshSyncManager.swift (O21) i paczki z O31:
// digest odsyłamy tylko przy brakach, zmiany z 1 s idą jednym digestem,
// licznik wymian rośnie tylko, gdy przeszedł choć jeden wpis.
// Zasady „stare” to wersja sprzed O21, żeby pokazać, że test łapie tamten błąd.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeMessage, encodeMessage, makeBatches, makeDigest, makeSighting, mergeSightings } from '../src/index.ts';
import type { Sighting, SyncMessage } from '../src/index.ts';

const NOW = 1765012345;
const BROADCAST_DELAY_S = 1;

// powtarzalne liczby losowe
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

interface Event {
  at: number;
  seq: number;
  run: () => void;
}

class Net {
  time = 0;
  messages = 0;
  sentSightings = 0;
  private queue: Event[] = [];
  private seq = 0;
  private linkFree = new Map<string, number>();
  private rand: () => number;

  constructor(seed: number) {
    this.rand = rng(seed);
  }

  at(delay: number, run: () => void) {
    this.queue.push({ at: this.time + delay, seq: this.seq++, run });
  }

  // Wiadomości na jednym łączu przychodzą w kolejności wysłania, jak w Multipeer (.reliable)
  deliver(from: string, to: string, run: () => void) {
    const key = `${from}>${to}`;
    const at = Math.max(this.linkFree.get(key) ?? 0, this.time + 0.01 + this.rand() * 0.15);
    this.linkFree.set(key, at);
    this.messages++;
    this.queue.push({ at, seq: this.seq++, run });
  }

  // Zwraca true, gdy siatka ucichła przed limitem zdarzeń
  runUntilQuiet(maxEvents = 50_000, until = Infinity): boolean {
    let done = 0;
    while (this.queue.length > 0) {
      this.queue.sort((a, b) => a.at - b.at || a.seq - b.seq);
      if (this.queue[0].at > until) {
        this.time = until;
        return false;
      }
      const next = this.queue.shift()!;
      this.time = next.at;
      next.run();
      if (++done >= maxEvents) return false;
    }
    if (until !== Infinity) this.time = until;
    return true;
  }
}

type Rules = 'nowe' | 'stare';

class Phone {
  readonly store = new Map<string, Sighting>();
  readonly peers = new Map<string, Phone>();
  exchanges = 0;
  digestsSent = 0;

  private sentDone = new Set<string>();
  private gotDone = new Set<string>();
  private lastAsked = new Map<string, Set<string>>();
  private moved = new Set<string>();
  private pendingExcluded: Set<string> | null = null;
  // tylko stare zasady
  private awaitingDigest = new Set<string>();

  readonly name: string;
  private net: Net;
  private rules: Rules;

  constructor(name: string, net: Net, rules: Rules = 'nowe') {
    this.name = name;
    this.net = net;
    this.rules = rules;
  }

  now(): number {
    return NOW + Math.floor(this.net.time);
  }

  // jak sesja Multipeer w stanie .connected: obie strony zaczynają od digestu
  connected(peer: Phone) {
    this.peers.set(peer.name, peer);
    this.lastAsked.delete(peer.name);
    this.sendDigest(peer);
  }

  addOwn(s: Sighting) {
    if (this.store.has(s.id)) return;
    this.store.set(s.id, s);
    this.broadcastDigest();
  }

  broadcastDigest(except?: string) {
    if (this.rules === 'stare') {
      for (const peer of this.peers.values()) if (peer.name !== except) this.sendDigest(peer);
      return;
    }
    const skip = new Set(except ? [except] : []);
    if (this.pendingExcluded) {
      this.pendingExcluded = new Set([...this.pendingExcluded].filter((n) => skip.has(n)));
      return;
    }
    this.pendingExcluded = skip;
    this.net.at(BROADCAST_DELAY_S, () => {
      const skipNow = this.pendingExcluded;
      if (!skipNow) return;
      this.pendingExcluded = null;
      for (const peer of this.peers.values()) {
        if (!skipNow.has(peer.name)) this.sendDigest(peer);
      }
    });
  }

  // bez zbierania zmian, do odtworzenia wyścigu z O21
  sendDigest(peer: Phone) {
    if (this.rules === 'stare') this.awaitingDigest.add(peer.name);
    this.sentDone.delete(peer.name);
    this.gotDone.delete(peer.name);
    this.digestsSent++;
    this.send(peer, makeDigest(this.store.values(), this.now()));
  }

  private send(peer: Phone, message: SyncMessage) {
    const text = encodeMessage(message);
    if (message.type === 'batch') this.net.sentSightings += message.sightings.length;
    this.net.deliver(this.name, peer.name, () => {
      const decoded = decodeMessage(text);
      assert.ok(decoded, 'wiadomość musi się zdekodować');
      peer.receive(this, decoded);
    });
  }

  private receive(from: Phone, message: SyncMessage) {
    const name = from.name;
    switch (message.type) {
      case 'digest': {
        if (this.rules === 'stare') {
          // przed O21: na każdy niezamówiony digest odpowiadamy swoim
          const wasAwaiting = this.awaitingDigest.delete(name);
          if (!wasAwaiting) {
            this.sendDigest(from);
            this.awaitingDigest.delete(name);
          }
          for (const batch of makeBatches(this.store.values(), message.ids, this.now())) this.send(from, batch);
          this.send(from, { type: 'done' });
          this.sentDone.add(name);
          this.finishIfDone(name);
          break;
        }
        const missing = new Set(message.ids.filter((id) => !this.store.has(id)));
        const asked = this.lastAsked.get(name);
        if (missing.size === 0) {
          this.lastAsked.delete(name);
        } else if (!asked || !sameSet(missing, asked)) {
          this.lastAsked.set(name, missing);
          this.sendDigest(from);
        }
        const batches = makeBatches(this.store.values(), message.ids, this.now());
        for (const batch of batches) this.send(from, batch);
        if (batches.some((b) => b.sightings.length > 0)) this.moved.add(name);
        this.send(from, { type: 'done' });
        this.sentDone.add(name);
        this.finishIfDone(name);
        break;
      }
      case 'batch': {
        const result = mergeSightings(this.store, message.sightings, this.now());
        if (result.added.length > 0 || result.improved.length > 0) {
          this.moved.add(name);
          this.broadcastDigest(name);
        }
        break;
      }
      case 'done':
        this.gotDone.add(name);
        this.finishIfDone(name);
        break;
    }
  }

  private finishIfDone(name: string) {
    if (!this.sentDone.has(name) || !this.gotDone.has(name)) return;
    this.sentDone.delete(name);
    this.gotDone.delete(name);
    if (this.moved.delete(name) || this.rules === 'stare') this.exchanges++;
  }
}

function sameSet(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

function link(a: Phone, b: Phone) {
  a.connected(b);
  b.connected(a);
}

function beacon(n: number): string {
  return n.toString(16).padStart(28, '0');
}

async function sighting(n: number, seenAt: number, hops = 0): Promise<Sighting> {
  return makeSighting({ beaconIdHex: beacon(n), seenAt, lat: 52.25, lon: 21.03, accuracyM: 8, rssi: -60, hops });
}

test('ślad idzie A → B → C i siatka cichnie', async () => {
  const net = new Net(1);
  const [a, b, c] = ['a', 'b', 'c'].map((n) => new Phone(n, net));
  link(a, b);
  link(b, c);
  assert.ok(net.runUntilQuiet(), 'puste telefony po połączeniu muszą ucichnąć');

  a.addOwn(await sighting(1, a.now()));
  assert.ok(net.runUntilQuiet(), 'po nowym wpisie siatka musi ucichnąć');

  const [only] = [...c.store.values()];
  assert.equal(c.store.size, 1);
  assert.equal(only.hops, 2);
  assert.equal([...b.store.values()][0].hops, 1);
  // A → B i B → C: po jednej wymianie z ruchem po każdej stronie
  assert.equal(a.exchanges + b.exchanges + c.exchanges, 4);
});

async function raceOfTwoDigests(rules: Rules): Promise<{ quiet: boolean; a: Phone; b: Phone }> {
  const net = new Net(2);
  const a = new Phone('a', net, rules);
  const b = new Phone('b', net, rules);
  link(a, b);
  net.runUntilQuiet();
  a.addOwn(await sighting(1, a.now()));
  b.addOwn(await sighting(2, b.now()));
  // tak było na telefonach: dwa digesty do tego samego telefonu, zanim przyszła odpowiedź
  a.sendDigest(b);
  a.sendDigest(b);
  b.sendDigest(a);
  return { quiet: net.runUntilQuiet(2_000), a, b };
}

test('stare zasady: dwa digesty szybko po sobie dają nieskończoną pętlę', async () => {
  const { quiet } = await raceOfTwoDigests('stare');
  assert.equal(quiet, false, 'test musi łapać błąd sprzed O21');
});

test('dwa digesty szybko po sobie nie robią pętli (błąd z O21)', async () => {
  const net = new Net(2);
  const a = new Phone('a', net);
  const b = new Phone('b', net);
  link(a, b);
  net.runUntilQuiet();

  a.addOwn(await sighting(1, a.now()));
  b.addOwn(await sighting(2, b.now()));
  // tak było na telefonach: dwa digesty do tego samego telefonu, zanim przyszła odpowiedź
  a.sendDigest(b);
  a.sendDigest(b);
  b.sendDigest(a);

  assert.ok(net.runUntilQuiet(2_000), 'wymiana musi się skończyć');
  assert.equal(a.store.size, 2);
  assert.equal(b.store.size, 2);
  assert.ok(a.digestsSent + b.digestsSent < 15, `za dużo digestów: ${a.digestsSent + b.digestsSent}`);
});

test('wpisy, których nie da się przesłać (hops 10), nie robią pętli', async () => {
  const net = new Net(3);
  const a = new Phone('a', net);
  const b = new Phone('b', net);
  const s1 = { ...(await sighting(1, NOW)), hops: 10 };
  const s2 = { ...(await sighting(2, NOW)), hops: 10 };
  a.store.set(s1.id, s1);
  b.store.set(s2.id, s2);

  link(a, b);
  assert.ok(net.runUntilQuiet(2_000), 'obie strony czegoś nie mają, ale muszą ucichnąć');
  assert.equal(net.sentSightings, 0);
  assert.equal(a.exchanges + b.exchanges, 0, 'puste wymiany nie zwiększają licznika');
  assert.ok(a.digestsSent + b.digestsSent <= 4, `za dużo digestów: ${a.digestsSent + b.digestsSent}`);
});

test('5 telefonów przez 20 min z nowymi wykryciami: wszyscy mają wszystko, licznik rośnie z ruchem', async () => {
  const net = new Net(4);
  const phones = ['a', 'b', 'c', 'd', 'e'].map((n) => new Phone(n, net));
  for (let i = 0; i < phones.length; i++) {
    for (let j = i + 1; j < phones.length; j++) link(phones[i], phones[j]);
  }
  net.runUntilQuiet();

  let created = 0;
  for (let minute = 0; minute < 20; minute++) {
    for (const [i, phone] of phones.entries()) {
      // każdy telefon co minutę zapisuje jedno wykrycie, jak BeaconManager (raz na 60 s)
      phone.addOwn(await sighting(1000 + minute * 10 + i, phone.now()));
      created++;
    }
    // minuta życia siatki; telefony mogą jeszcze wymieniać, gdy przyjdzie kolejne wykrycie
    net.runUntilQuiet(50_000, (minute + 1) * 60);
  }
  assert.ok(net.runUntilQuiet(), 'po ostatnim wykryciu siatka musi ucichnąć');

  for (const phone of phones) assert.equal(phone.store.size, created, `${phone.name} ma wszystkie wpisy`);
  const exchanges = phones.reduce((sum, p) => sum + p.exchanges, 0);
  const digests = phones.reduce((sum, p) => sum + p.digestsSent, 0);
  // każdy wpis musi dojść do 4 telefonów, a wymiana liczy się po obu stronach
  assert.ok(exchanges >= created, `za mało wymian: ${exchanges}`);
  assert.ok(exchanges <= created * 4 * 2, `za dużo wymian: ${exchanges} na ${created} wpisów`);
  // to zalew między 5 telefonami, każdy z każdym, ale skończony
  assert.ok(digests <= created * 4 * 5, `za dużo digestów: ${digests}`);
});

test('ponad 200 wpisów: przy zgodnych bazach nic nie leci, nowy wpis leci sam (O31)', async () => {
  const net = new Net(5);
  const a = new Phone('a', net);
  const b = new Phone('b', net);
  for (let i = 0; i < 450; i++) {
    const s = await sighting(5000 + i, NOW - i * 60);
    a.store.set(s.id, s);
    b.store.set(s.id, { ...s });
  }

  link(a, b);
  assert.ok(net.runUntilQuiet());
  assert.equal(net.sentSightings, 0, 'te same 450 wpisów po obu stronach');
  assert.equal(a.exchanges + b.exchanges, 0);

  a.addOwn(await sighting(1, a.now()));
  assert.ok(net.runUntilQuiet());
  assert.equal(net.sentSightings, 1);
  assert.equal(b.store.size, 451);
});

test('3 telefony przez 20 min: nowe zasady dają dużo mniej wymian niż stare', async () => {
  async function run(rules: Rules): Promise<number> {
    const net = new Net(6);
    const phones = ['a', 'b', 'c'].map((n) => new Phone(n, net, rules));
    link(phones[0], phones[1]);
    link(phones[1], phones[2]);
    link(phones[0], phones[2]);
    net.runUntilQuiet(20_000);
    for (let minute = 0; minute < 20; minute++) {
      for (const [i, phone] of phones.entries()) {
        // każdy telefon widzi dwa pozostałe beacony, czyli 2 wykrycia na minutę
        phone.addOwn(await sighting(2000 + minute * 10 + i * 2, phone.now()));
        phone.addOwn(await sighting(2001 + minute * 10 + i * 2, phone.now()));
      }
      net.runUntilQuiet(3_000, (minute + 1) * 60);
    }
    return phones.reduce((sum, p) => sum + p.exchanges, 0);
  }
  const before = await run('stare');
  const after = await run('nowe');
  // nowych wpisów jest 120, każdy musi dojść do 2 telefonów
  assert.ok(after <= 120 * 2 * 2, `nowe zasady: ${after} wymian`);
  assert.ok(after * 5 < before, `stare ${before}, nowe ${after}`);
});
