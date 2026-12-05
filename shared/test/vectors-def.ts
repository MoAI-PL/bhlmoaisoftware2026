import {
  beaconIdHexFor,
  beaconUuid,
  distanceFromRssi,
  distanceLabel,
  fromHex,
  sightingId,
  splitIntoFrames,
  toBase64Url,
  toHex,
  uint64BE,
  utf8,
  windowIndex,
} from '../src/index.ts';

const SECRET_A = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
const SECRET_B = 'f3a91c07d2e4b85a6c3e19f0a7d248be5c06e1b73d9fa24860c5e8173b2d4af9';

const BEACON_CASES = [
  { name: 'zwykłe okno 900 s', secret: SECRET_A, unixSeconds: 1765012345, windowSeconds: 900 },
  { name: 'ostatnia sekunda okna 900 s', secret: SECRET_A, unixSeconds: 1961112 * 900 - 1, windowSeconds: 900 },
  { name: 'pierwsza sekunda następnego okna 900 s', secret: SECRET_A, unixSeconds: 1961112 * 900, windowSeconds: 900 },
  { name: 'tryb demo, okno 30 s', secret: SECRET_A, unixSeconds: 1765012345, windowSeconds: 30 },
  { name: 'tryb demo, granica okna 30 s', secret: SECRET_A, unixSeconds: 58833750 * 30, windowSeconds: 30 },
  { name: 'okno zerowe', secret: SECRET_B, unixSeconds: 0, windowSeconds: 900 },
  { name: 'inny sekret', secret: SECRET_B, unixSeconds: 1765065600, windowSeconds: 900 },
];

const SIGHTING_CASES = [
  { beaconIdHex: '7621ed8d6c1d2aa69034c73af0e7', seenAt: 1765012345 },
  { beaconIdHex: '7621ed8d6c1d2aa69034c73af0e7', seenAt: 1765012379 },
  { beaconIdHex: '7621ed8d6c1d2aa69034c73af0e7', seenAt: 1765012380 },
];

export async function buildVectors() {
  const beacons = [];
  for (const c of BEACON_CASES) {
    const secret = fromHex(c.secret);
    const index = windowIndex(c.unixSeconds, c.windowSeconds);
    const beaconIdHex = await beaconIdHexFor(secret, index);
    beacons.push({
      name: c.name,
      secretHex: c.secret,
      secretBase64Url: toBase64Url(secret),
      unixSeconds: c.unixSeconds,
      windowSeconds: c.windowSeconds,
      windowIndex: index,
      windowIndexBytesHex: toHex(uint64BE(index)),
      beaconIdHex,
      beaconUuid: beaconUuid(beaconIdHex),
    });
  }

  const sightingIds = [];
  for (const c of SIGHTING_CASES) {
    sightingIds.push({
      ...c,
      hashInput: `${c.beaconIdHex}_${Math.floor(c.seenAt / 60)}`,
      id: await sightingId(c.beaconIdHex, c.seenAt),
    });
  }

  const distances = [-40, -59, -70, -84, -100].map((rssi) => ({
    rssi,
    meters: Number(distanceFromRssi(rssi).toFixed(3)),
    label: distanceLabel(distanceFromRssi(rssi)),
  }));

  const framePayload = '{"type":"done"}';
  const frames = {
    msgId: 7,
    frameSize: 12,
    payloadText: framePayload,
    framesHex: splitIntoFrames(7, utf8(framePayload), 12).map(toHex),
  };

  return { protocolVersion: 1, beacons, sightingIds, distances, frames };
}
