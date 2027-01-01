
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('French mille and Italian mila are read as thousand', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function getPath'));
  const { parseNum, isNumericEntry } = new Function(body + '; return { parseNum, isNumericEntry };')();
  for (const text of ['800 mille', '800 mila']) {
    assert.equal(isNumericEntry(text), true, text);
    assert.equal(parseNum(text), 800000, text);
  }
  assert.equal(parseNum('800 mil'), 800000000);
});

test('wonder fields accept mille and mila', () => {
  const src = fs.readFileSync(new URL('../js/wonder-ui.js', import.meta.url), 'utf8');
  assert.ok(src.includes('mille|mila'));
});
