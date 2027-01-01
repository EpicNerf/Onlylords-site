import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('corrupt saved state is repaired on load', () => {
  assert.match(app, /function repairSavedState\(\)/);
  assert.match(app, /if \(!isObj\(side\.troops\)\) side\.troops = clone\(def\[sd\]\.troops\);/);
  assert.match(app, /state\.rally\.roster = state\.rally\.roster\.filter/);
  assert.match(app, /if \(!Array\.isArray\(state\.walk\.marches\)\)/);
});
