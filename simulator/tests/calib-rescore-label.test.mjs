import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('calibration re-score says it uses the Legacy JS estimate', () => {
  assert.match(html, /Re-score with Legacy JS settings/);
  assert.equal(html.includes('Re-score with current settings'), false);
  assert.match(app, /Re-scored with the <b>Legacy JS<\/b> estimate/);
});
