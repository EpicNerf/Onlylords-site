
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Turkish milyon and bin are read as million and thousand', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function getPath'));
  const { parseNum, isNumericEntry } = new Function(body + '; return { parseNum, isNumericEntry };')();
  assert.equal(isNumericEntry('1.5 milyon'), true);
  assert.equal(parseNum('1.5 milyon'), 1500000);
  assert.equal(isNumericEntry('800 bin'), true);
  assert.equal(parseNum('800 bin'), 800000);
});
