import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function loadParseTime() {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseTime'), app.indexOf('function getPath'));
  return new Function(body + '; return parseTime;')();
}

test('walk times written with hours are read as hours, not as the hour number in seconds', () => {
  const parseTime = loadParseTime();
  assert.equal(parseTime('1h'), 3600);
  assert.equal(parseTime('1hr'), 3600);
  assert.equal(parseTime('2 hours'), 7200);
  assert.equal(parseTime('1h2m'), 3720);
  assert.equal(parseTime('1h02m03s'), 3723);
  assert.equal(parseTime('1h 2m 3s'), 3723);
  assert.equal(parseTime('1:02:03'), 3723);
  assert.equal(parseTime('1m45s'), 105);
  assert.equal(parseTime('1:45'), 105);
});
