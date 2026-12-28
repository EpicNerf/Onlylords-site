import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('a trailing period does not drop a familiar level or hero grade', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5.').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua Lv 5.').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5., Frostwing L4').items, [{ name: 'Gargantua', n: 5 }, { name: 'Frostwing', n: 4 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G3.').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L.5').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G.3').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
});
