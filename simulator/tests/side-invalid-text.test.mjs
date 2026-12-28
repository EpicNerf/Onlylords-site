import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('unreadable text in stats, troops, and infirmary keeps the stored value', () => {
  assert.match(app, /var rawSide = String\(e\.target\.value\)\.trim\(\);/);
  assert.match(app, /if \(rawSide !== '' && !isNumericEntry\(rawSide\)\) \{ save\(\); return; \}/);
});
test('stats and infirmary fields redisplay the stored value after change', () => {
  assert.match(app, /troopPath === 'infirmaryCapacity' \|\| troopPath === 'currentWounded'/);
});
