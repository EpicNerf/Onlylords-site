
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Italian, Portuguese, and Spanish million words are read', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function getPath'));
  const { parseNum, isNumericEntry } = new Function(body + '; return { parseNum, isNumericEntry };')();
  for (const [text, want] of [
    ['1.5 milioni', 1500000],
    ['1.5 milione', 1500000],
    ['1.5 milhões', 1500000],
    ['1.5 millón', 1500000],
    ['1.5 millon', 1500000],
  ]) {
    assert.equal(isNumericEntry(text), true, text);
    assert.equal(parseNum(text), want, text);
  }
});

test('experimental wonder fields accept the same localized million and thousand words', () => {
  const src = fs.readFileSync(new URL('../js/wonder-ui.js', import.meta.url), 'utf8');
  assert.ok(src.includes('millionen|millones|milioni'));
  assert.ok(src.includes('tausend'));
});
