
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('Italian e separates familiar and hero lists', () => {
  const fam = SC.parseFamiliarList('Gargantua L5 e Blackwing L3');
  assert.deepEqual(fam.items.map(i => [i.name, i.n]), [['Gargantua', 5], ['Blackwing', 3]]);
  assert.deepEqual(fam.unrecognized, []);
  const heroes = SC.parseHeroList('Rose Knight G3 e Oath Keeper G4');
  assert.deepEqual(heroes.items.map(i => [i.name, i.grade]), [['Rose Knight', 3], ['Oath Keeper', 4]]);
  assert.equal(SC.parseHeroList('Child of Light').items[0].name, 'Child of Light');
});
