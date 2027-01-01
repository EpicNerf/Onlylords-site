
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('conjunctions between walk-time parts are ignored', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const start = app.indexOf('function parseTime');
  const end = app.indexOf('\n  function ', start + 10);
  const parseTime = new Function(app.slice(start, end) + '; return parseTime;')();
  assert.equal(parseTime('1 minuto y 30 segundos'), 90);
  assert.equal(parseTime('1 minute and 30 seconds'), 90);
  assert.equal(parseTime('1 Minute und 30 Sekunden'), 90);
  assert.equal(parseTime('1:45'), 105);
  assert.equal(parseTime('105'), 105);
});
