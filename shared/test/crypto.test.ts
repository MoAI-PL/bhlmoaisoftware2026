import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  beaconIdAt,
  beaconIdsInRange,
  beaconUuid,
  fromBase64Url,
  generateSecret,
  idsToMatch,
  parseBeaconUuid,
  rescueToken,
  sightingId,
  toBase64Url,
  toHex,
  windowIndex,
} from '../src/crypto';

const { vectors } = JSON.parse(readFileSync(new URL('./vectors.json', import.meta.url), 'utf8'));

test('wektory: hash, UUID beaconu i id wpisu zgadzają się z vectors.json', async () => {
  for (const v of vectors) {
    const secret = fromBase64Url(v.secretBase64Url);
    assert.equal(toHex(secret), v.secretHex);
    assert.equal(windowIndex(v.unixSeconds, v.windowSeconds), v.windowIndex);
    const id = await beaconIdAt(secret, v.unixSeconds, v.windowSeconds);
    assert.equal(id, v.beaconIdHex);
    assert.equal(beaconUuid(id), v.beaconUuid);
    assert.equal(parseBeaconUuid(v.beaconUuid), id);
    assert.equal(await sightingId(id, v.unixSeconds), v.sightingId);
  }
});

test('identyfikator zmienia się na granicy okna i nie zmienia w jego środku', async () => {
  const secret = generateSecret();
  const a = await beaconIdAt(secret, 1765000799);
  const b = await beaconIdAt(secret, 1765000800);
  const c = await beaconIdAt(secret, 1765001000);
  assert.notEqual(a, b);
  assert.equal(b, c);
  assert.equal(a.length, 28);
});

test('różne sekrety dają różne identyfikatory w tym samym oknie', async () => {
  assert.notEqual(await beaconIdAt(generateSecret(), 1765000800), await beaconIdAt(generateSecret(), 1765000800));
});

test('Base64URL bez znaków =, + i / w obie strony', () => {
  const secret = generateSecret();
  const text = toBase64Url(secret);
  assert.doesNotMatch(text, /[=+/]/);
  assert.deepEqual(fromBase64Url(text), secret);
});

test('parseBeaconUuid odrzuca obce UUID', () => {
  assert.equal(parseBeaconUuid('0000180F-0000-1000-8000-00805F9B34FB'), null);
  assert.equal(parseBeaconUuid('6F646E31-0000-4000-8000-000000000001'), null);
});

test('rodzina rozpoznaje hash sprzed godziny, obcy sekret nie pasuje', async () => {
  const secret = generateSecret();
  const now = 1765012345;
  const seen = await beaconIdAt(secret, now - 3600);
  assert.ok((await idsToMatch(secret, now, false)).has(seen));
  assert.ok(!(await idsToMatch(generateSecret(), now, false)).has(seen));
  const demoSeen = await beaconIdAt(secret, now - 45, 30);
  assert.ok((await idsToMatch(secret, now, true)).has(demoSeen));
});

test('token ratownika obejmuje tylko wybrany okres', async () => {
  const secret = generateSecret();
  const now = 1765012345;
  const token = await rescueToken(secret, 'Ania (szukana)', now - 6 * 3600, now);
  assert.ok(token.tokens.length >= 24 && token.tokens.length <= 25);
  assert.ok(token.tokens.includes(await beaconIdAt(secret, now - 3600)));
  assert.ok(!token.tokens.includes(await beaconIdAt(secret, now - 7 * 3600)));
  assert.equal((await beaconIdsInRange(secret, now - 1800, now, 30)).length, 61);
});
