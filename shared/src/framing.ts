// Dzielenie wiadomości na ramki BLE (szczebel 2).
// Nagłówek 6 bajtów: [msgId u8][flags u8][index u16 BE][count u16 BE], potem dane.

export const FRAME_HEADER_BYTES = 6;
export const FLAG_LAST = 0x01;
export const REASSEMBLY_TIMEOUT_MS = 10_000;

export function splitIntoFrames(msgId: number, payload: Uint8Array, frameSize: number): Uint8Array[] {
  const chunk = frameSize - FRAME_HEADER_BYTES;
  if (chunk < 1) throw new Error(`ramka ${frameSize} B jest za mała`);
  const count = Math.max(1, Math.ceil(payload.length / chunk));
  if (count > 0xffff) throw new Error('wiadomość za duża');

  const frames: Uint8Array[] = [];
  for (let index = 0; index < count; index++) {
    const part = payload.subarray(index * chunk, (index + 1) * chunk);
    const frame = new Uint8Array(FRAME_HEADER_BYTES + part.length);
    const view = new DataView(frame.buffer);
    view.setUint8(0, msgId & 0xff);
    view.setUint8(1, index === count - 1 ? FLAG_LAST : 0);
    view.setUint16(2, index);
    view.setUint16(4, count);
    frame.set(part, FRAME_HEADER_BYTES);
    frames.push(frame);
  }
  return frames;
}

export interface FrameHeader {
  msgId: number;
  last: boolean;
  index: number;
  count: number;
}

export function readHeader(frame: Uint8Array): FrameHeader | null {
  if (frame.length < FRAME_HEADER_BYTES) return null;
  const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
  return {
    msgId: view.getUint8(0),
    last: (view.getUint8(1) & FLAG_LAST) !== 0,
    index: view.getUint16(2),
    count: view.getUint16(4),
  };
}

interface Pending {
  count: number;
  parts: Map<number, Uint8Array>;
  startedAt: number;
}

// Składa ramki po msgId i index. Niepełną wiadomość porzuca po 10 s.
export class Reassembler {
  private pending = new Map<number, Pending>();

  push(frame: Uint8Array, nowMs: number): Uint8Array | null {
    this.dropStale(nowMs);
    const header = readHeader(frame);
    if (!header || header.count === 0 || header.index >= header.count) return null;

    let entry = this.pending.get(header.msgId);
    if (!entry || entry.count !== header.count) {
      entry = { count: header.count, parts: new Map(), startedAt: nowMs };
      this.pending.set(header.msgId, entry);
    }
    entry.parts.set(header.index, frame.slice(FRAME_HEADER_BYTES));
    if (entry.parts.size < entry.count) return null;

    this.pending.delete(header.msgId);
    let size = 0;
    for (const part of entry.parts.values()) size += part.length;
    const out = new Uint8Array(size);
    let offset = 0;
    for (let i = 0; i < entry.count; i++) {
      const part = entry.parts.get(i)!;
      out.set(part, offset);
      offset += part.length;
    }
    return out;
  }

  dropStale(nowMs: number): void {
    for (const [id, entry] of this.pending) {
      if (nowMs - entry.startedAt > REASSEMBLY_TIMEOUT_MS) this.pending.delete(id);
    }
  }

  get pendingCount(): number {
    return this.pending.size;
  }
}
