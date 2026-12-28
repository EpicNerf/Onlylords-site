
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('localized level words are read as familiar levels', () => {
  for (const text of ['Gargantua nivel 5', 'Gargantua Stufe 5', 'Gargantua niveau 5', 'Gargantua livello 5', 'Gargantua nível 5', 'nivel 5 Gargantua']) {
    const fam = SC.parseFamiliarList(text);
    assert.deepEqual(fam.unrecognized, [], text);
    assert.equal(fam.items[0].name, 'Gargantua', text);
    assert.equal(fam.items[0].n, 5, text);
  }
});

test('localized grade words are read as hero grades', () => {
  for (const text of ['Rose Knight grado 3', 'Rose Knight grau 3']) {
    const hero = SC.parseHeroList(text);
    assert.deepEqual(hero.unrecognized, [], text);
    assert.equal(hero.items[0].name, 'Rose Knight', text);
    assert.equal(hero.items[0].grade, 3, text);
  }
  const lone = SC.parseFamiliarList('Gargantua No 5');
  assert.deepEqual(lone.unrecognized, ['Gargantua No 5']);
});
