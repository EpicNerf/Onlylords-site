import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('defender reds caption does not claim overflow when there are no reds', () => {
  assert.match(app, /inf\.deadTotal > 0 \? 'overflow past infirmary' : 'no overflow: all defender losses fit in the infirmary'/);
  assert.equal(app.includes('<div class="small muted">overflow past infirmary</div>'), false);
});
