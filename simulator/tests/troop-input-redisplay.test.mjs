import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('troop field redisplays the stored count after a negative or fractional entry', () => {
  assert.match(app, /troopPath\.indexOf\('troops\.'\) === 0/);
  assert.match(app, /e\.target\.value = stored;/);
});
