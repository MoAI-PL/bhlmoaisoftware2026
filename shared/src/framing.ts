// Dzielenie wiadomości na ramki BLE i składanie z powrotem.
// Nagłówek 6 bajtów: [msgId u8][flags u8, 0x01 = ostatnia][index u16 BE][count u16 BE]
export const FRAME_HEADER = 6;
export const FLAG_LAST = 0x01;
export const REASSEMBLY_TIMEOUT_MS = 10_000;

export function encodeFrames(msgId: number, payload: Uint8Array, frameSize: number): Uint8Array[] {
  const chunk = frameSize - FRAME_HEADER;
  if (chunk <= 0) throw new Error('Za mała ramka');
  const count = Math.max(1, Math.ceil(payload.length / chunk));
  const frames: Uint8Array[] = [];
  for (let i = 0; i < count; i++) {
    const data = payload.subarray(i * chunk, (i + 1) * chunk);
    const frame = new Uint8Array(FRAME_HEADER + data.length);
    const view = new DataView(frame.buffer);
    view.setUint8(0, msgId & 0xff);
    view.setUint8(1, i === count - 1 ? FLAG_LAST : 0);
    view.setUint16(2, i);
    view.setUint16(4, count);
    frame.set(data, FRAME_HEADER);
    frames.push(frame);
  }
  return frames;
}

interface Pending {
  parts: (Uint8Array | undefined)[];
  received: number;
  startedAt: number;
}

/** Składa ramki po msgId. Niepełną wiadomość porzuca po REASSEMBLY_TIMEOUT_MS. */
export class FrameAssembler {
  private pending = new Map<number, Pending>();

  push(frame: Uint8Array, nowMs: number): Uint8Array | null {
    for (const [id, p] of this.pending) if (nowMs - p.startedAt > REASSEMBLY_TIMEOUT_MS) this.pending.delete(id);
    if (frame.length < FRAME_HEADER) return null;
    const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
    const msgId = view.getUint8(0);
    const index = view.getUint16(2);
    const count = view.getUint16(4);
    if (count === 0 || index >= count) return null;

    let p = this.pending.get(msgId);
    if (!p || p.parts.length !== count) {
      p = { parts: new Array(count), received: 0, startedAt: nowMs };
      this.pending.set(msgId, p);
    }
    if (!p.parts[index]) {
      p.parts[index] = frame.slice(FRAME_HEADER);
      p.received++;
    }
    if (p.received < count) return null;

    this.pending.delete(msgId);
    const total = p.parts.reduce((n, part) => n + part!.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const part of p.parts) {
      out.set(part!, offset);
      offset += part!.length;
    }
    return out;
  }
}
