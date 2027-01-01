import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('familiar level suffixes are kept instead of dropping the familiar', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua level 1').items, [{ name: 'Gargantua', n: 1 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua').items, [{ name: 'Gargantua', n: 10 }]);
  assert.deepEqual(SC.parseFamiliarList('Snow Beast L1, Bon Appeti').items, [{ name: 'Snow Beast', n: 1 }, { name: 'Bon Appeti', n: 10 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L11').unrecognized, ['Gargantua L11']);
});

test('defender hero grade and rank suffixes are kept instead of dropping the hero', () => {
  assert.deepEqual(SC.parseHeroList('Rose Knight G3', 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Watcher rank 4', 5).items, [{ name: 'Watcher', grade: 5, rank: 4 }]);
  assert.deepEqual(SC.parseHeroList('Snow Queen G2 rank 3', 5).items, [{ name: 'Snow Queen', grade: 2, rank: 3 }]);
  assert.deepEqual(SC.parseHeroList('Snow Queen', 5).items, [{ name: 'Snow Queen', grade: 5, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G9', 5).unrecognized, ['Rose Knight G9']);
});
