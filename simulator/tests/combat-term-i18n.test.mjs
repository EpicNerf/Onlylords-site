import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8');

test('non-Arabic packs keep English combat verdicts', () => {
  assert.match(src, /COMBAT_TERMS/);
  assert.match(src, /code !== 'ar'/);
  assert.match(src, /'BURN'/);
  assert.match(src, /'WALKBACK'/);
  assert.match(src, /'WONDER CAPTURED'/);
  assert.match(src, /'Infantry Phalanx'/);
  assert.match(src, /'Cavalry'/);
});
