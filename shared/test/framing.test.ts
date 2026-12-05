import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeFrames, FRAME_HEADER, FrameAssembler, REASSEMBLY_TIMEOUT_MS } from '../src/framing';

const payload = new TextEncoder().encode(JSON.stringify({ type: 'digest', ids: Array.from({ length: 200 }, (_, i) => i.toString(16).padStart(16, '0')) }));

test('wiadomość dzielona na ramki i składana z powrotem, także w złej kolejności i z powtórkami', () => {
  const frames = encodeFrames(7, payload, 182);
  assert.ok(frames.length > 1);
  assert.ok(frames.every((f) => f.length <= 182));
  assert.equal(frames.at(-1)![1], 1);

  const asm = new FrameAssembler();
  const shuffled = [...frames].reverse();
  let out: Uint8Array | null = null;
  for (const f of [shuffled[0], ...shuffled]) out = asm.push(f, 0) ?? out;
  assert.deepEqual(out, payload);
});

test('pusta wiadomość to jedna ramka z samym nagłówkiem', () => {
  const frames = encodeFrames(1, new Uint8Array(), 20);
  assert.equal(frames.length, 1);
  assert.equal(frames[0].length, FRAME_HEADER);
  assert.deepEqual(new FrameAssembler().push(frames[0], 0), new Uint8Array());
});

test('dwie wiadomości naraz składają się osobno', () => {
  const a = encodeFrames(1, new Uint8Array(100).fill(1), 40);
  const b = encodeFrames(2, new Uint8Array(100).fill(2), 40);
  const asm = new FrameAssembler();
  const done: Uint8Array[] = [];
  for (let i = 0; i < a.length; i++) {
    for (const f of [a[i], b[i]]) {
      const out = asm.push(f, 0);
      if (out) done.push(out);
    }
  }
  assert.equal(done.length, 2);
  assert.ok(done[0].every((x) => x === 1));
  assert.ok(done[1].every((x) => x === 2));
});

test('niepełna wiadomość przepada po limicie czasu', () => {
  const frames = encodeFrames(3, payload, 100);
  const asm = new FrameAssembler();
  asm.push(frames[0], 0);
  for (const f of frames.slice(1)) assert.equal(asm.push(f, REASSEMBLY_TIMEOUT_MS + 1), null);
});
