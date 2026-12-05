// Generuje shared/test/vectors.json, z którym porównuje się implementacja w Swift.
// Uruchomienie: npm run vectors -w shared
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildVectors } from '../test/vectors-def.ts';

const target = fileURLToPath(new URL('../test/vectors.json', import.meta.url));
const vectors = await buildVectors();
writeFileSync(target, JSON.stringify(vectors, null, 2) + '\n');
console.log(`zapisano ${vectors.beacons.length} przypadków beaconu do ${target}`);
