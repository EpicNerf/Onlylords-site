
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Portuguese milhão and milhares are read', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function getPath'));
  const { parseNum, isNumericEntry } = new Function(body + '; return { parseNum, isNumericEntry };')();
  assert.equal(isNumericEntry('1.5 milhão'), true);
  assert.equal(parseNum('1.5 milhão'), 1500000);
  assert.equal(parseNum('1.5 milhao'), 1500000);
  assert.equal(parseNum('800 milhares'), 800000);
});
