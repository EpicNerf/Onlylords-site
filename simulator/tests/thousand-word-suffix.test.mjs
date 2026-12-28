import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('thousand word suffixes are read as thousands', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function parseTime'));
  const { parseNum, isNumericEntry } = new Function(body + '; return { parseNum, isNumericEntry };')();
  assert.equal(isNumericEntry('800 thousand'), true);
  assert.equal(parseNum('800 thousand'), 800000);
  assert.equal(parseNum('1.5 thousand'), 1500);
  assert.equal(parseNum('1,5 thousand'), 1500);
  assert.equal(parseNum('800k'), 800000);
  assert.equal(parseNum('1.5 million'), 1500000);
  assert.equal(isNumericEntry('abc'), false);
});
