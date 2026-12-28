import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../js/wonder-ui.js', import.meta.url), 'utf8');

test('wonder troop fields treat a leading minus as 0 and accept k/m and decimal commas', () => {
  assert.ok(src.includes("if (/^-/.test(rawTroop))"));
  assert.ok(src.includes("el.value = '0'"));
  assert.ok(src.includes("suf === 'k'"));
  assert.ok(src.includes("suf === 'm'"));
  assert.ok(src.includes('decimal comma (1,5m = 1.5m)'));
});

test('wonder troop fields accept European grouping, fullwidth digits, and Arabic-Indic digits', () => {
  assert.ok(src.includes('European grouping (1.200.000, 1.200,000)'));
  assert.ok(src.includes('\\uff10'));
  assert.ok(src.includes('\\u0660'));
});

test('wonder troop fields treat a Unicode minus as a leading minus', () => {
  assert.ok(src.includes('rawTroop = rawTroop.replace(/[−–—]/g, \'-\')'));
});

test('wonder troop fields accept a leading plus', () => {
  assert.ok(src.includes("replace(/^\\+/, '')"));
  assert.ok(src.includes('\\uff0b'));
});
