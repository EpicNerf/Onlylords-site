import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('familiars and heroes past the fifth are reported as not sent', () => {
  const f = SC.parseFamiliarList('Gargantua, Blackwing, Frostwing, Queen Bee, Jade Wyrm, Snow Beast');
  assert.equal(f.items.length, 5);
  assert.deepEqual(f.ignored, ['Snow Beast']);
  const h = SC.parseHeroList('Rose Knight, Watcher, Child of Light, Snow Queen, Demon Slayer, Tracker', 5);
  assert.equal(h.items.length, 5);
  assert.deepEqual(h.ignored, ['Tracker']);
  assert.deepEqual(SC.parseFamiliarList('Gargantua, Blackwing').ignored, []);
});

test('results warn when more than five names were entered', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.equal((app.match(/Only 5 are sent to BattleSimDll\. Not sent:/g) || []).length, 2);
  assert.match(app, /ignoredFamiliars: atkFams\.ignored/);
});
