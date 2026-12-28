import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('fullwidth and Arabic-Indic familiar levels are kept instead of defaulting to 10', () => {
  for (const s of ['Gargantua Ｌ５', 'Gargantua L５', 'Gargantua lv５', 'Gargantua ٥', 'Gargantua L٥', 'Gargantua ۵']) {
    assert.deepEqual(SC.parseFamiliarList(s).items, [{ name: 'Gargantua', n: 5 }], s);
    assert.deepEqual(SC.parseFamiliarList(s).unrecognized, [], s);
  }
  assert.deepEqual(SC.parseFamiliarList('Ｇargantua L5').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5').items, [{ name: 'Gargantua', n: 5 }]);
});

test('fullwidth and Arabic-Indic hero grades and ranks are kept instead of defaulting to G5', () => {
  for (const s of ['Rose Knight Ｇ３', 'Rose Knight G３', 'Rose Knight ٣']) {
    assert.deepEqual(SC.parseHeroList(s, 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }], s);
  }
  assert.deepEqual(SC.parseHeroList('Rose Knight G٣ R٤', 5).items, [{ name: 'Rose Knight', grade: 3, rank: 4 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight rank ٤', 5).items, [{ name: 'Rose Knight', grade: 5, rank: 4 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G3', 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
});
