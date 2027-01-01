import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('decimal comma before a scientific exponent is a decimal point', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function parseTime'));
  const { parseNum } = new Function(body + '; return { parseNum };')();
  assert.equal(parseNum('1,5e6'), 1500000);
  assert.equal(parseNum('1,5E6'), 1500000);
  assert.equal(parseNum('1.5e6'), 1500000);
  assert.equal(parseNum('1,2m'), 1200000);
  assert.equal(parseNum('1,200'), 1200);
});
