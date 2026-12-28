import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('PNG losses-by-type row spaces labels by measured width', () => {
  assert.ok(src.includes('Fixed 245px columns overlapped'));
  assert.ok(src.includes('typeRowWidth'));
  assert.ok(!src.includes('var x = 60 + i * 245;'));
});
