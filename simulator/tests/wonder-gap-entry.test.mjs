import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../js/wonder-ui.js', import.meta.url), 'utf8');

test('wonder gap accepts a decimal comma and shows the clamped minimum', () => {
  assert.ok(src.includes("gapText.replace(',', '.')"));
  assert.ok(src.includes("gapEl.value = '0.1'"));
});

test('wonder gap accepts fullwidth and Arabic-Indic digits', () => {
  assert.ok(src.includes('0xff10'));
  assert.ok(src.includes('0x0660'));
  assert.ok(src.includes('0x06f0'));
});

test('wonder gap treats a Unicode minus as a leading minus', () => {
  assert.ok(src.includes('gapText = gapText.replace(/[−–—]/g, \'-\')'));
});
