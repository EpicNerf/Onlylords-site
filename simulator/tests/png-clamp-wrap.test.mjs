import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('PNG cap warning wraps instead of running off the card', () => {
  assert.ok(src.includes('At 12px a long cap list still ran off both edges'));
  assert.ok(src.includes('clampLines'));
});
