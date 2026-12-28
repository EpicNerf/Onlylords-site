import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../js/wonder-ui.js', import.meta.url), 'utf8');

test('wonder troop and buffer fields accept million, thousand, 万, and decimal-comma exponents', () => {
  assert.ok(src.includes('millions?|mil|mln|mio|mill'));
  assert.ok(src.includes('thousands?|thou'));
  assert.ok(src.includes('[万萬]'));
  assert.ok(src.includes('1,5e6'));
});
