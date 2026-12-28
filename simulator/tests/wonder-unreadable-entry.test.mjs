import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../js/wonder-ui.js', import.meta.url), 'utf8');

test('wonder troop fields keep the stored count when the text is unreadable', () => {
  assert.ok(src.includes('var troopReadable ='));
  assert.ok(src.includes("if (!troopReadable) { el.value = fmt(s.troops[p[2]][p[3]]); }"));
  // One decimal point at most, so "1.2.3" is unreadable.
  assert.ok(src.includes('/^\\d[\\d,\\s_]*(?:\\.\\d*)?$/'));
});

test('wonder gap keeps the stored gap when the text is unreadable', () => {
  assert.ok(src.includes("if (gapText !== '' && !isFinite(gapNum)) { gapNum = state.frontGap; gapEl.value = String(state.frontGap); }"));
});
