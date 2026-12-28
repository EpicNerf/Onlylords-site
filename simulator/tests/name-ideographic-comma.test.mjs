import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('fullwidth and ideographic commas separate familiar and hero lists', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua，L5').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5、Frostwing L4').items, [{ name: 'Gargantua', n: 5 }, { name: 'Frostwing', n: 4 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight，G3').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G3、Watcher G4').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }, { name: 'Watcher', grade: 4, rank: 8 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5, Frostwing L4').items, [{ name: 'Gargantua', n: 5 }, { name: 'Frostwing', n: 4 }]);
});
