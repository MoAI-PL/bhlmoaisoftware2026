import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  beaconIdFromUuid,
  beaconIdHexFor,
  beaconUuid,
  candidateBeaconIds,
  currentBeaconIdHex,
  fromHex,
  randomSecret,
  rescueTokens,
  secretFromBase64Url,
  secretToBase64Url,
  toHex,
  uint64BE,
  windowIndex,
} from '../src/index.ts';

const SECRET = fromHex('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f');

test('HMAC zgadza się z niezależnym liczeniem w node:crypto', async () => {
  for (const index of [0, 1, 1961111, 1961112, 58833750, 2 ** 40]) {
    const expected = createHmac('sha256', SECRET).update(uint64BE(index)).digest('hex').slice(0, 28);
    assert.equal(await beaconIdHexFor(SECRET, index), expected);
  }
});

test('uint64 big-endian', () => {
  assert.equal(toHex(uint64BE(1961124)), '00000000001deca4');
  assert.equal(toHex(uint64BE(2 ** 40)), '0000010000000000');
});

test('numer okna i zmiana identyfikatora na granicy', async () => {
  assert.equal(windowIndex(1765000799), 1961111);
  assert.equal(windowIndex(1765000800), 1961112);
  assert.equal(windowIndex(1765012345, 30), 58833744);
  const before = await currentBeaconIdHex(SECRET, 1765000799);
  const after = await currentBeaconIdHex(SECRET, 1765000800);
  assert.notEqual(before, after);
  assert.equal(before, await currentBeaconIdHex(SECRET, 1765000799 - 899));
});

test('UUID beaconu w obie strony', () => {
  const uuid = beaconUuid('7621ed8d6c1d2aa69034c73af0e7');
  assert.equal(uuid, '0DA17621-ED8D-6C1D-2AA6-9034C73AF0E7');
  assert.equal(beaconIdFromUuid(uuid), '7621ed8d6c1d2aa69034c73af0e7');
  assert.equal(beaconIdFromUuid(uuid.toLowerCase()), '7621ed8d6c1d2aa69034c73af0e7');
  assert.equal(beaconIdFromUuid('6F646E31-0000-4000-8000-000000000001'), null);
  assert.equal(beaconIdFromUuid('180F'), null);
});

test('sekret: base64url bez "=" i z powrotem', () => {
  const secret = randomSecret();
  const text = secretToBase64Url(secret);
  assert.equal(text.length, 43);
  assert.doesNotMatch(text, /[+/=]/);
  assert.deepEqual(secretFromBase64Url(text), secret);
  assert.throws(() => secretFromBase64Url('AAEC'));
});

test('kandydaci rodziny obejmują 48 h wstecz i jedno okno do przodu', async () => {
  const now = 1765012345;
  const ids = await candidateBeaconIds(SECRET, now);
  assert.equal(ids.length, 48 * 4 + 2);
  assert.ok(ids.includes(await currentBeaconIdHex(SECRET, now)));
  assert.ok(ids.includes(await currentBeaconIdHex(SECRET, now - 48 * 3600)));
  assert.ok(ids.includes(await currentBeaconIdHex(SECRET, now + 900)));

  const demo = await candidateBeaconIds(SECRET, now, true);
  assert.equal(demo.length, ids.length + 48 * 120 + 2);
  assert.ok(demo.includes(await currentBeaconIdHex(SECRET, now, true)));
});

test('token ratownika: 24 hashe zwykle, 61 w trybie demo', async () => {
  const now = 1765012345;
  const tokens = await rescueTokens(SECRET, now);
  assert.equal(tokens.length, 24);
  assert.equal(tokens.at(-1), await currentBeaconIdHex(SECRET, now));
  assert.equal(tokens[0], await currentBeaconIdHex(SECRET, now - 23 * 900));

  const demo = await rescueTokens(SECRET, now, true);
  assert.equal(demo.length, 61);
  assert.equal(demo.at(-1), await currentBeaconIdHex(SECRET, now, true));
});
