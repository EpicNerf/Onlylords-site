
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('Spanish and German rank words are read as hero ranks', () => {
  for (const text of ['Rose Knight rango 4', 'Rose Knight Rang 4', 'rango 4 Rose Knight']) {
    const hero = SC.parseHeroList(text);
    assert.deepEqual(hero.unrecognized, [], text);
    assert.equal(hero.items[0].name, 'Rose Knight', text);
    assert.equal(hero.items[0].rank, 4, text);
  }
  const both = SC.parseHeroList('Rose Knight G3 rango 4');
  assert.equal(both.items[0].grade, 3);
  assert.equal(both.items[0].rank, 4);
});
