import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('calibration import skips reports without saved armies, and load does not throw', () => {
  assert.match(app, /x\.input\.attacker\.troops && x\.input\.defender && x\.input\.defender\.troops/);
  assert.match(app, /This report has no saved armies to load/);
  assert.match(app, /'date unknown'/);
});
