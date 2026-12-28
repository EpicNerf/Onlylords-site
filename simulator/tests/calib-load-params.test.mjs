import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('Load into simulator restores the model assumptions saved with the calibration report', () => {
  assert.match(app, /if \(en\.input\.params && typeof en\.input\.params === 'object'\)/);
  assert.match(app, /state\.params = Object\.assign\(\{\}, state\.params, clone\(en\.input\.params\)\);/);
});
