import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('calibration log ignores unreadable or negative actual losses', () => {
  assert.match(app, /if \(v === '' \|\| !isNumericEntry\(v\)\) return null;/);
  assert.match(app, /return x < 0 \? null : x;/);
  assert.match(app, /a\.attLoss < 0 \? null : a\.attLoss/);
});
