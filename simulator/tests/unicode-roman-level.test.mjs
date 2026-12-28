import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('unicode roman numerals are familiar levels and hero grades', () => {
  assert.equal(SC.parseFamiliarList('Gargantua Ⅴ').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua LⅤ').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua ⅴ').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua Ⅹ').items[0].n, 10);
  assert.equal(SC.parseHeroList('Rose Knight Ⅲ').items[0].grade, 3);
  assert.equal(SC.parseHeroList('Rose Knight GⅢ').items[0].grade, 3);
  assert.deepEqual(SC.parseFamiliarList('Gargantua V').unrecognized, ['Gargantua V']);
});
