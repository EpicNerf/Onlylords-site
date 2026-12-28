
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('y, und, and et separate familiar and hero lists', () => {
  for (const text of ['Gargantua L5 y Blackwing L3', 'Gargantua L5 und Blackwing L3', 'Gargantua L5 et Blackwing L3']) {
    const fam = SC.parseFamiliarList(text);
    assert.deepEqual(fam.items.map(i => [i.name, i.n]), [['Gargantua', 5], ['Blackwing', 3]], text);
    assert.deepEqual(fam.unrecognized, [], text);
  }
  const heroes = SC.parseHeroList('Rose Knight G3 y Oath Keeper G4');
  assert.deepEqual(heroes.items.map(i => [i.name, i.grade]), [['Rose Knight', 3], ['Oath Keeper', 4]]);
  assert.equal(SC.parseHeroList('Snow Queen').items[0].name, 'Snow Queen');
});
