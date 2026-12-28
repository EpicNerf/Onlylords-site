
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Turkish walk-time words and Dutch en are read', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const start = app.indexOf('function parseTime');
  const end = app.indexOf('\n  function ', start + 10);
  const parseTime = new Function(app.slice(start, end) + '; return parseTime;')();
  assert.equal(parseTime('1 dakika'), 60);
  assert.equal(parseTime('2 dakika'), 120);
  assert.equal(parseTime('1 saat'), 3600);
  assert.equal(parseTime('1 minuut en 30 seconden'), 90);
  assert.equal(parseTime('105'), 105);
});
