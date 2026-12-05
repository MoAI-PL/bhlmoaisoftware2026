// Kurier QR: paczka zdarzeń sync zamieniona na serię kodów QR i z powrotem.
//
// Droga danych: zdarzenia -> MessagePack -> deflate -> base64url -> kawałki.
// Każdy kawałek to jeden kod QR w formacie:
//   CT1|<id paczki>|<numer od 0>|<liczba kawałków>|<dane>
// Odbiorca zbiera kawałki w dowolnej kolejności, aż ma komplet.
import { decode, encode } from '@msgpack/msgpack';
import { deflateSync, inflateSync } from 'fflate';
import type { SyncEvent } from '../types';

const PREFIX = 'CT1';

// Ok. 300 znaków na kod: telefon czyta to pewnie z ekranu innego telefonu.
export const DEFAULT_CHUNK = 300;

export interface EncodedPacket {
  id: string;
  frames: string[];
  /** rozmiar po kompresji, tyle faktycznie przenosi kurier */
  bytes: number;
  /** dla porównania: te same zdarzenia jako zwykły JSON */
  jsonBytes: number;
}

export function encodePacket(events: SyncEvent[], chunkSize = DEFAULT_CHUNK): EncodedPacket {
  const packed = deflateSync(encode(events), { level: 9 });
  const text = toBase64Url(packed);
  const id = Math.random().toString(36).slice(2, 8);

  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += chunkSize) chunks.push(text.slice(i, i + chunkSize));

  return {
    id,
    frames: chunks.map((chunk, i) => [PREFIX, id, i, chunks.length, chunk].join('|')),
    bytes: packed.length,
    jsonBytes: new TextEncoder().encode(JSON.stringify(events)).length,
  };
}

export interface CollectorState {
  id: string | null;
  received: number;
  total: number;
  missing: number[];
}

/** Zbiera zeskanowane kody jednej paczki. Powtórzone i obce kody są pomijane. */
export class FrameCollector {
  private id: string | null = null;
  private total = 0;
  private chunks = new Map<number, string>();

  /** Zwraca true, jeśli kod był nowym kawałkiem tej paczki. */
  add(text: string): boolean {
    const parts = text.split('|');
    if (parts.length !== 5 || parts[0] !== PREFIX) return false;
    const [, id, index, total, data] = parts;
    const i = Number(index);
    const n = Number(total);
    if (!Number.isInteger(i) || !Number.isInteger(n) || i < 0 || i >= n) return false;

    // Pierwszy kod wyznacza paczkę; kod z innej paczki zaczyna zbieranie od nowa.
    if (this.id !== id) {
      this.id = id;
      this.total = n;
      this.chunks.clear();
    }
    if (this.chunks.has(i)) return false;
    this.chunks.set(i, data);
    return true;
  }

  get state(): CollectorState {
    const missing: number[] = [];
    for (let i = 0; i < this.total; i++) if (!this.chunks.has(i)) missing.push(i);
    return { id: this.id, received: this.chunks.size, total: this.total, missing };
  }

  get done() {
    return this.total > 0 && this.chunks.size === this.total;
  }

  /** Składa paczkę. Rzuca błąd, gdy brakuje kawałków albo dane są uszkodzone. */
  result(): { id: string; events: SyncEvent[]; bytes: number } {
    if (!this.done) throw new Error('Paczka niekompletna');
    let text = '';
    for (let i = 0; i < this.total; i++) text += this.chunks.get(i);
    const packed = fromBase64Url(text);
    const data = decode(inflateSync(packed));
    if (!Array.isArray(data) || !data.every(isSyncEvent)) throw new Error('Nieprawidłowe dane w paczce');
    return { id: this.id!, events: data, bytes: packed.length };
  }
}

function isSyncEvent(value: unknown): value is SyncEvent {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.entity === 'string' &&
    typeof e.entityId === 'string' &&
    (e.op === 'create' || e.op === 'update') &&
    typeof e.hlc === 'string' &&
    typeof e.fields === 'object'
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

// Potwierdzenie doręczenia: odbiorca pokazuje jeden mały kod, kurier go skanuje
// i wie, że paczka dotarła, mimo że żaden z telefonów nie ma sieci.
//   CTR1|<id paczki>|<liczba zdarzeń>|<nazwa odbiorcy>
const RECEIPT_PREFIX = 'CTR1';

export interface Receipt {
  packetId: string;
  count: number;
  receiver: string;
}

export function encodeReceipt(r: Receipt): string {
  return [RECEIPT_PREFIX, r.packetId, r.count, r.receiver.replace(/\|/g, ' ')].join('|');
}

export function parseReceipt(text: string): Receipt | null {
  const parts = text.split('|');
  if (parts.length !== 4 || parts[0] !== RECEIPT_PREFIX) return null;
  const count = Number(parts[2]);
  if (!Number.isInteger(count) || count < 0) return null;
  return { packetId: parts[1], count, receiver: parts[3] };
}
