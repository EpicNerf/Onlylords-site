import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Indonesian, Polish, Swedish, Russian, Romanian, and Hungarian walk-time words are read', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const start = app.indexOf('function parseTime');
  const end = app.indexOf('function getPath');
  const parseTime = new Function(app.slice(start, end) + '; return parseTime;')();
  assert.equal(parseTime('1 menit'), 60);
  assert.equal(parseTime('1 jam'), 3600);
  assert.equal(parseTime('30 detik'), 30);
  assert.equal(parseTime('1 minuta'), 60);
  assert.equal(parseTime('1 godzina'), 3600);
  assert.equal(parseTime('1 minut'), 60);
  assert.equal(parseTime('1 timme'), 3600);
  assert.equal(parseTime('1 минута'), 60);
  assert.equal(parseTime('1 час'), 3600);
  assert.equal(parseTime('30 секунд'), 30);
  assert.equal(parseTime('1 minută'), 60);
  assert.equal(parseTime('1 oră'), 3600);
  assert.equal(parseTime('1 perc'), 60);
  assert.equal(parseTime('1 óra'), 3600);
  assert.equal(parseTime('30 másodperc'), 30);
  assert.equal(parseTime('1 min'), 60);
  assert.equal(parseTime('1h45'), 3645);
});
