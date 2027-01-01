
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('niv abbreviation is read as a familiar level', () => {
  for (const text of ['Gargantua niv. 5', 'Gargantua niv 5']) {
    const fam = SC.parseFamiliarList(text);
    assert.deepEqual(fam.unrecognized, [], text);
    assert.equal(fam.items[0].n, 5, text);
  }
});
