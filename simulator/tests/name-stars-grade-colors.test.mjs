import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('N stars keeps the familiar level and hero grade', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua 3 stars').items, [{ name: 'Gargantua', n: 3 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua 3 star').items, [{ name: 'Gargantua', n: 3 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight 3 stars').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua star 3').items, [{ name: 'Gargantua', n: 3 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5').items, [{ name: 'Gargantua', n: 5 }]);
});

test('hero grade color words are read, and a familiar color word stays unrecognized', () => {
  assert.deepEqual(SC.parseHeroList('Rose Knight gold').items, [{ name: 'Rose Knight', grade: 5, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight purple').items, [{ name: 'Rose Knight', grade: 4, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight blue').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight green').items, [{ name: 'Rose Knight', grade: 2, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight white').items, [{ name: 'Rose Knight', grade: 1, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G3 rank 4').items, [{ name: 'Rose Knight', grade: 3, rank: 4 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua gold').unrecognized, ['Gargantua gold']);
});
