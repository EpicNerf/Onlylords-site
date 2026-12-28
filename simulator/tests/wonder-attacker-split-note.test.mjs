import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('wonder result note does not claim the attacker 60/40 split is unused', () => {
  assert.equal(app.includes('castle 60/40 attacker split does not apply'), false);
  assert.match(app, /attacker wounded\/dead numbers above still use the/);
  assert.match(app, /no attacker infirmary capacity is entered/);
});
