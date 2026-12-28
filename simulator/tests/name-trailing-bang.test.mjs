import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('trailing exclamation and question marks do not drop levels or grades', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5!').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5?').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G3!').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5.').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L.5').items, [{ name: 'Gargantua', n: 5 }]);
});
