import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('circled, superscript, and subscript digits are familiar levels and hero grades', () => {
  assert.equal(SC.parseFamiliarList('Gargantua ⑤').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua ❺').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua ⁵').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua ₅').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua ⑩').items[0].n, 10);
  assert.equal(SC.parseHeroList('Rose Knight ③').items[0].grade, 3);
  assert.equal(SC.parseHeroList('Rose Knight ³').items[0].grade, 3);
  assert.equal(SC.parseHeroList('Rose Knight ₃').items[0].grade, 3);
});
