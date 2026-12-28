
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Dutch uur is read as hours', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const start = app.indexOf('function parseTime');
  const end = app.indexOf('\n  function ', start + 10);
  const parseTime = new Function(app.slice(start, end) + '; return parseTime;')();
  assert.equal(parseTime('1 uur'), 3600);
  assert.equal(parseTime('2 uur'), 7200);
  assert.equal(parseTime('1 uur 30 min'), 5400);
  assert.equal(parseTime('1 hour'), 3600);
});
