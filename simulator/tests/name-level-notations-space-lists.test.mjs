import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('familiar levels written as x5, pact 5, P5, #5, or 5 lvl are kept', () => {
  for (const s of ['Gargantua x5', 'Gargantua ×5', 'Gargantua*5', 'Gargantua pact 5', 'Gargantua P5', 'Pact 5 Gargantua', 'Gargantua #5', 'Gargantua 5 lvl']) {
    assert.deepEqual(SC.parseFamiliarList(s).items, [{ name: 'Gargantua', n: 5 }], s);
    assert.deepEqual(SC.parseFamiliarList(s).unrecognized, [], s);
  }
  assert.deepEqual(SC.parseFamiliarList('Gargantua x11').items, []);
});

test('defender hero grades written as x3, #3, star 3, or a bare 3 are kept', () => {
  for (const s of ['Rose Knight x3', 'Rose Knight #3', 'Rose Knight star 3', 'Rose Knight 3']) {
    assert.deepEqual(SC.parseHeroList(s, 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }], s);
  }
});

test('familiar and defender hero names separated only by spaces are read', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5 Blackwing L3').items, [{ name: 'Gargantua', n: 5 }, { name: 'Blackwing', n: 3 }]);
  assert.deepEqual(SC.parseFamiliarList('Snow Beast L4 Queen Bee L2').items, [{ name: 'Snow Beast', n: 4 }, { name: 'Queen Bee', n: 2 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua foo Blackwing').unrecognized, ['Gargantua foo Blackwing']);
  assert.deepEqual(SC.parseHeroList('Rose Knight G3 Watcher G2', 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }, { name: 'Watcher', grade: 2, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Child of Light Rose Knight', 5).items, [{ name: 'Child of Light', grade: 5, rank: 8 }, { name: 'Rose Knight', grade: 5, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight foo Watcher', 5).unrecognized, ['Rose Knight foo Watcher']);
});

test('a level/10 max before the next familiar does not drop that familiar', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua Lv5/10 Blackwing 3/10').items, [{ name: 'Gargantua', n: 5 }, { name: 'Blackwing', n: 3 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua / Blackwing').items, [{ name: 'Gargantua', n: 10 }, { name: 'Blackwing', n: 10 }]);
});
