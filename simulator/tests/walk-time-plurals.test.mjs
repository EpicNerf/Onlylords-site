import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function loadParseTime() {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseTime'), app.indexOf('function getPath'));
  return new Function(body + '; return parseTime;')();
}

test('plural minute and second words, and minutes with bare seconds, are walk times', () => {
  const parseTime = loadParseTime();
  assert.equal(parseTime('2 mins'), 120);
  assert.equal(parseTime('2 minutes'), 120);
  assert.equal(parseTime('1 minute'), 60);
  assert.equal(parseTime('1 min 45 sec'), 105);
  assert.equal(parseTime('1m45'), 105);
  assert.equal(parseTime('1m 45'), 105);
  assert.equal(parseTime('90 seconds'), 90);
  assert.equal(parseTime('1h2mins'), 3720);
  assert.equal(parseTime('1 hour 2 min'), 3720);
  assert.equal(parseTime('1h'), 3600);
  assert.equal(parseTime('1h2m'), 3720);
  assert.equal(parseTime('1m45s'), 105);
  assert.equal(parseTime('1:45'), 105);
  assert.equal(parseTime('1.45'), 1.45);
});
