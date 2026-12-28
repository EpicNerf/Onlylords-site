import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('German and Spanish million and thousand words are read', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function getPath'));
  const { parseNum, isNumericEntry } = new Function(body + '; return { parseNum, isNumericEntry };')();
  for (const [text, want] of [
    ['1,5 Millionen', 1500000],
    ['2 Millionen', 2000000],
    ['1.5 millones', 1500000],
    ['800 Tausend', 800000],
    ['1.5 million', 1500000],
  ]) {
    assert.equal(isNumericEntry(text), true, text);
    assert.equal(parseNum(text), want, text);
  }
  assert.equal(isNumericEntry('abc'), false);
});
