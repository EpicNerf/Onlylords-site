
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('Spanish grade colors are read as hero grades', () => {
  for (const [text, grade] of [
    ['Rose Knight oro', 5],
    ['Rose Knight dorado', 5],
    ['Rose Knight lila', 4],
    ['Rose Knight morado', 4],
    ['Rose Knight azul', 3],
    ['Rose Knight verde', 2],
    ['Rose Knight blanco', 1],
  ]) {
    const hero = SC.parseHeroList(text);
    assert.deepEqual(hero.unrecognized, [], text);
    assert.equal(hero.items[0].grade, grade, text);
  }
});
