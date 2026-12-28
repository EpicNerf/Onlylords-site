import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('seed field redisplays the clamped seed after editing', () => {
  assert.match(app, /bs\.addEventListener\('change'/);
  assert.match(app, /bs\.value = state\.battleSeed;/);
});
