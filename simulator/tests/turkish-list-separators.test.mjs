
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('Turkish ve and ile separate familiar and hero lists', () => {
  for (const text of ['Gargantua L5 ve Blackwing L3', 'Gargantua L5 ile Blackwing L3']) {
    const fam = SC.parseFamiliarList(text);
    assert.deepEqual(fam.items.map(i => [i.name, i.n]), [['Gargantua', 5], ['Blackwing', 3]], text);
    assert.deepEqual(fam.unrecognized, [], text);
  }
  const heroes = SC.parseHeroList('Rose Knight G3 ve Oath Keeper G4');
  assert.deepEqual(heroes.items.map(i => [i.name, i.grade]), [['Rose Knight', 3], ['Oath Keeper', 4]]);
});
