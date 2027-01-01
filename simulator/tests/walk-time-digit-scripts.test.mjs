import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function loadParseTime() {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseTime'), app.indexOf('function getPath'));
  return new Function(body + '; return parseTime;')();
}

test('walk times read fullwidth and Arabic-Indic digits', () => {
  const parseTime = loadParseTime();
  assert.equal(parseTime('１０５'), 105);
  assert.equal(parseTime('1:４５'), 105);
  assert.equal(parseTime('١٠٥'), 105);
  assert.equal(parseTime('١:٤٥'), 105);
  assert.equal(parseTime('１：４５'), 105);
});

test('walk times read 1m45s and a seconds suffix', () => {
  const parseTime = loadParseTime();
  assert.equal(parseTime('1m45s'), 105);
  assert.equal(parseTime('1m'), 60);
  assert.equal(parseTime('105 s'), 105);
  assert.equal(parseTime('105,5'), 105.5);
  assert.equal(parseTime('1:45,5'), 105.5);
  assert.equal(parseTime('2:03:04'), 7384);
});
