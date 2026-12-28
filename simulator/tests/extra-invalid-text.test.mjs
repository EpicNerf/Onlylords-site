import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('unreadable extras text keeps the stored value instead of becoming 0', () => {
  assert.match(app, /function isNumericEntry\(v\)/);
  assert.match(app, /if \(raw !== '' && !isNumericEntry\(raw\)\) \{ save\(\); return; \}/);
});
test('extras field redisplays the stored value after change', () => {
  assert.match(app, /if \(e\.target\.value\.trim\(\) !== shownExtra\) e\.target\.value = shownExtra;/);
});
