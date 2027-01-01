import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('a leading familiar level split off by a comma applies to the next familiar', () => {
  assert.deepEqual(SC.parseFamiliarList('L5, Gargantua').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('L5, Gargantua').unrecognized, []);
  assert.deepEqual(SC.parseFamiliarList('Lv 3, Frostwing').items, [{ name: 'Frostwing', n: 3 }]);
  assert.deepEqual(SC.parseFamiliarList('L5, Gargantua L2').items, [{ name: 'Gargantua', n: 2 }]);
  assert.deepEqual(SC.parseFamiliarList('L5, Gargantua L2').unrecognized, ['L5']);
  assert.deepEqual(SC.parseFamiliarList('L5').unrecognized, ['L5']);
  assert.deepEqual(SC.parseFamiliarList('Gargantua, L5').items, [{ name: 'Gargantua', n: 5 }]);
});
