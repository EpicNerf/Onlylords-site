import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('legacy PNG says when Castle or Wonder was selected but not applied', () => {
  assert.match(app, /CASTLE' : 'WONDER'\) \+ ' NOT APPLIED'/);
});
