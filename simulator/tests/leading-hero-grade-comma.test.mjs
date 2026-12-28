import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('a leading hero grade or rank split off by a comma applies to the next hero', () => {
  assert.deepEqual(SC.parseHeroList('G3, Rose Knight').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('R4, Rose Knight').items, [{ name: 'Rose Knight', grade: 5, rank: 4 }]);
  assert.deepEqual(SC.parseHeroList('G3, Rose Knight R2').items, [{ name: 'Rose Knight', grade: 3, rank: 2 }]);
  assert.deepEqual(SC.parseHeroList('grade 3, Rose Knight').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('G3').unrecognized, ['G3']);
  assert.deepEqual(SC.parseHeroList('G3, Rose Knight G2').unrecognized, ['G3']);
  assert.deepEqual(SC.parseHeroList('Rose Knight, G3').items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
});
