import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('calibration log saves base attacker stats and load restores them instead of the stats that already include Armaments', () => {
  assert.match(app, /baseStats: clone\(state\.attacker\.stats\)/);
  assert.match(app, /stats: loggedBaseAttackerStats\(en\)/);
  assert.match(app, /function loggedBaseAttackerStats\(en\)/);
  assert.match(app, /if \(en\.simMeta && en\.simMeta\.baseStats\) return clone\(en\.simMeta\.baseStats\);/);
});
