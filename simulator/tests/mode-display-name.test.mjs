import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('results and Discord copy show Field, Castle, and Wonder instead of campo and castillo', () => {
  assert.match(app, /function modeLabel\(m\) \{ return m === 'wonder' \? 'Wonder' : m === 'castillo' \? 'Castle' : 'Field'; \}/);
  assert.match(app, /IGG BattleSimDll · ' \+ esc\(modeLabel\(r\.mode\)\)/);
  assert.match(app, /r\.isLordsSim \? \(' \[' \+ modeLabel\(r\.mode\) \+ '\]'\)/);
  assert.match(app, /legacy estimate, ' \+ modeLabel\(copyLegacyMode\) \+ ' not applied/);
  assert.doesNotMatch(app, /IGG BattleSimDll · ' \+ esc\(r\.mode\)/);
});
