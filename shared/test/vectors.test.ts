import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildVectors } from './vectors-def.ts';

// vectors.json idzie do apki iOS, więc musi zgadzać się z kodem
test('vectors.json jest aktualny', async () => {
  const saved = JSON.parse(readFileSync(new URL('./vectors.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved, JSON.parse(JSON.stringify(await buildVectors())), 'uruchom: npm run vectors -w shared');
  assert.ok(saved.beacons.length >= 5);
});
