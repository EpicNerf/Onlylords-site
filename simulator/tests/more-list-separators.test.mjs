import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('Indonesian, Polish, Swedish, Romanian, and Hungarian conjunctions separate familiar and hero lists', () => {
  for (const text of [
    'Gargantua L5 dan Blackwing L3',
    'Gargantua L5 i Blackwing L3',
    'Gargantua L5 oraz Blackwing L3',
    'Gargantua L5 och Blackwing L3',
    'Gargantua L5 și Blackwing L3',
    'Gargantua L5 és Blackwing L3',
  ]) {
    const parsed = SC.parseFamiliarList(text);
    assert.deepEqual(parsed.items.map((item) => [item.name, item.n]), [['Gargantua', 5], ['Blackwing', 3]], text);
    assert.deepEqual(parsed.unrecognized, [], text);
  }
  for (const text of [
    'Rose Knight G5 dan Trickster G4',
    'Rose Knight G5 i Trickster G4',
    'Rose Knight G5 och Trickster G4',
    'Rose Knight G5 și Trickster G4',
    'Rose Knight G5 és Trickster G4',
  ]) {
    const parsed = SC.parseHeroList(text);
    assert.deepEqual(parsed.items.map((item) => [item.name, item.grade]), [['Rose Knight', 5], ['Trickster', 4]], text);
    assert.deepEqual(parsed.unrecognized, [], text);
  }
});
