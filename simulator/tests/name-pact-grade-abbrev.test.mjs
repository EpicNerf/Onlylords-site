import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('pact hyphen, dotted P level, and grd/gr grade abbreviations are read', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua pact-5').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua P.5').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight grd 3').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight gr 3').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight gold rank 2').items, [{ name: 'Rose Knight', grade: 5, rank: 2 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight purple R3').items, [{ name: 'Rose Knight', grade: 4, rank: 3 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G3 rank 4').items, [{ name: 'Rose Knight', grade: 3, rank: 4 }]);
});
