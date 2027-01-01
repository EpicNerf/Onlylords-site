import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('star marks and dotted level letters keep familiar levels', () => {
  for (const s of ['Gargantua ★5', 'Gargantua 5★', 'Gargantua L.5', 'Gargantua pact level 5', 'Gargantua PL5']) {
    assert.deepEqual(SC.parseFamiliarList(s).items, [{ name: 'Gargantua', n: 5 }], s);
    assert.deepEqual(SC.parseFamiliarList(s).unrecognized, [], s);
  }
});

test('star marks and dotted grade letters keep defender hero grades and ranks', () => {
  for (const s of ['Rose Knight ★3', 'Rose Knight 3★', 'Rose Knight G.3']) {
    assert.deepEqual(SC.parseHeroList(s, 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }], s);
  }
  assert.deepEqual(SC.parseHeroList('Rose Knight R.4', 5).items, [{ name: 'Rose Knight', grade: 5, rank: 4 }]);
});
