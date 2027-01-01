import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

function parsers() {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function getPath'));
  return new Function(body + '; return { parseNum, isNumericEntry, parseTime };')();
}

test('million abbreviations, thousand abbreviation, fullwidth suffixes, and 万 are read', () => {
  const { parseNum, isNumericEntry } = parsers();
  for (const [text, want] of [
    ['1.5 mio.', 1500000],
    ['1.5 mill', 1500000],
    ['1.5 mill.', 1500000],
    ['1,5 mill', 1500000],
    ['1.5 million.', 1500000],
    ['800 thou', 800000],
    ['1.5ｍ', 1500000],
    ['1.5ｋ', 1500],
    ['150万', 1500000],
    ['150萬', 1500000],
    ['1.5万', 15000],
    ['1.5 million', 1500000],
    ['1,2m', 1200000],
    ['1,200', 1200],
  ]) {
    assert.equal(isNumericEntry(text), true, text);
    assert.equal(parseNum(text), want, text);
  }
  assert.equal(isNumericEntry('1.5mm'), false);
  assert.equal(isNumericEntry('abc'), false);
});

test('apostrophe minutes and decimal minute or hour walk times', () => {
  const { parseTime } = parsers();
  assert.equal(parseTime("1'45"), 105);
  assert.equal(parseTime('1′45'), 105);
  assert.equal(parseTime('1’45'), 105);
  assert.equal(parseTime('1.5m'), 90);
  assert.equal(parseTime('2.5 minutes'), 150);
  assert.equal(parseTime('1,5 min'), 90);
  assert.equal(parseTime('1.5h'), 5400);
  assert.equal(parseTime('1h'), 3600);
  assert.equal(parseTime('1h2m'), 3720);
  assert.equal(parseTime('1m45'), 105);
  assert.equal(parseTime('2 mins'), 120);
});

test('hyphen or underscore level, trailing colon, attached grade-rank, and parenthesized color', () => {
  assert.equal(SC.parseFamiliarList('Gargantua L-5').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua L_5').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua L5:').items[0].n, 5);
  assert.equal(SC.parseFamiliarList('Gargantua L.5').items[0].n, 5);
  const hero = SC.parseHeroList('Rose Knight g3r4').items[0];
  assert.equal(hero.grade, 3);
  assert.equal(hero.rank, 4);
  const gold = SC.parseHeroList('Rose Knight (gold)').items[0];
  assert.equal(gold.name, 'Rose Knight');
  assert.equal(gold.grade, 5);
});
