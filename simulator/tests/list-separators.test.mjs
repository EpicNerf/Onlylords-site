import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');
test('familiar and defender hero lists accept semicolons and new lines as separators', () => {
  assert.deepEqual(SC.parseFamiliarList('Blackwing; Frostwing').items.map((f) => f.name), ['Blackwing', 'Frostwing']);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5\nSnow Beast L3').items, [{ name: 'Gargantua', n: 5 }, { name: 'Snow Beast', n: 3 }]);
  const h = SC.parseHeroList('Watcher; Child of Light\nRose Knight G2', 5);
  assert.deepEqual(h.items.map((x) => x.name), ['Watcher', 'Child of Light', 'Rose Knight']);
  assert.equal(h.items[2].grade, 2);
  assert.deepEqual(h.unrecognized, []);
});
