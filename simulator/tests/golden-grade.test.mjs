
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('golden and goldfarben are read as hero grade 5', () => {
  for (const text of ['Rose Knight golden', 'Rose Knight goldfarben']) {
    const hero = SC.parseHeroList(text);
    assert.deepEqual(hero.unrecognized, [], text);
    assert.equal(hero.items[0].grade, 5, text);
  }
});
