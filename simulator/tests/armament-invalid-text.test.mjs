import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('unreadable Armament percent or rating keeps the stored value', () => {
  assert.match(app, /if \(pctRaw !== '' && !isNumericEntry\(pctRaw\)\)/);
  assert.match(app, /isNumericEntry\(ratingEl\.value\)/);
  assert.match(app, /e\.target\.matches\('\[data-arm=rating\]'\)/);
});
