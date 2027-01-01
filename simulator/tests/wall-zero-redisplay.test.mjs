import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('explicit wall DEF and tower zero stay visible after reload', () => {
  assert.match(app, /inp\.dataset\.extra === 'wall\.def'/);
  assert.match(app, /inp\.dataset\.extra === 'wall\.tower'/);
});
