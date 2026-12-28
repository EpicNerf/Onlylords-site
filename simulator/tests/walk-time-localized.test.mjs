
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('trailing periods and localized walk-time words are read', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const start = app.indexOf('function parseTime');
  const end = app.indexOf('\n  function ', start + 10);
  const parseTime = new Function(app.slice(start, end) + '; return parseTime;')();
  assert.equal(parseTime('1 min.'), 60);
  assert.equal(parseTime('2 minutes.'), 120);
  assert.equal(parseTime('1 minuto'), 60);
  assert.equal(parseTime('2 minutos'), 120);
  assert.equal(parseTime('2 Minuten'), 120);
  assert.equal(parseTime('90 segundos'), 90);
  assert.equal(parseTime('1 Stunde'), 3600);
  assert.equal(parseTime('1 hora'), 3600);
  assert.equal(parseTime('1 minute'), 60);
  assert.equal(parseTime('1:45'), 105);
  assert.equal(parseTime('1.5'), 1.5);
});
