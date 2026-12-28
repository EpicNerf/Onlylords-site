import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const start = app.indexOf('function parseNum');
const end = app.indexOf('function parseTime');
const parseNum = vm.runInNewContext(app.slice(start, end) + '\nparseNum;');

test('decimal commas are not read as thousands separators', () => {
  assert.equal(parseNum('1,2m'), 1200000);
  assert.equal(parseNum('1,25m'), 1250000);
  assert.equal(parseNum('2,5k'), 2500);
  assert.equal(parseNum('1,200,000'), 1200000);
  assert.equal(parseNum('1,200'), 1200);
  assert.equal(parseNum('1.2m'), 1200000);
});

const isNumericEntry = vm.runInNewContext(app.slice(start, end) + '\nisNumericEntry;');

test('European grouping with a decimal comma is read as that number', () => {
  assert.equal(parseNum('1.234,5'), 1234.5);
  assert.equal(parseNum('1.234,56'), 1234.56);
  assert.equal(parseNum('12.345,6k'), 12345600);
  assert.equal(isNumericEntry('1.234,5'), true);
  assert.equal(parseNum('1,2m'), 1200000);
  assert.equal(parseNum('1,200,000'), 1200000);
  assert.equal(parseNum('1.2m'), 1200000);
  assert.equal(isNumericEntry('1.000.000'), true);
  assert.equal(parseNum('1.000.000'), 1000000);
});

test('apostrophe and non-breaking thousands separators are read', () => {
  assert.equal(parseNum("1'200'000"), 1200000);
  assert.equal(parseNum('1\u2019200\u2019000'), 1200000);
  assert.equal(parseNum('1\u00a0200\u00a0000'), 1200000);
  assert.equal(parseNum('1\u202f200\u202f000'), 1200000);
  assert.equal(isNumericEntry("1'200'000"), true);
  assert.equal(isNumericEntry('1\u00a0200\u00a0000'), true);
  assert.equal(parseNum('1,2m'), 1200000);
  assert.equal(parseNum('1.234,5'), 1234.5);
  assert.equal(isNumericEntry('abc'), false);
});

test('European dot grouping is read when it is unambiguous', () => {
  assert.equal(parseNum('1.200.000'), 1200000);
  assert.equal(parseNum('12.345.678'), 12345678);
  assert.equal(parseNum('1.200,000'), 1200);
  assert.equal(isNumericEntry('1.200.000'), true);
  assert.equal(parseNum('1.200'), 1.2);
  assert.equal(parseNum('1.234,5'), 1234.5);
  assert.equal(parseNum('1,2m'), 1200000);
});

test('fullwidth digits and punctuation are read as numbers', () => {
  assert.equal(parseNum('１２３４'), 1234);
  assert.equal(parseNum('１，２００，０００'), 1200000);
  assert.equal(parseNum('１．５m'), 1500000);
  assert.equal(isNumericEntry('１２３４'), true);
  assert.equal(isNumericEntry('abc'), false);
});

test('Arabic-Indic digits and separators are read as numbers', () => {
  assert.equal(parseNum('١٢٣٤'), 1234);
  assert.equal(parseNum('۱۲۳۴'), 1234);
  assert.equal(parseNum('١٬٢٠٠٬٠٠٠'), 1200000);
  assert.equal(parseNum('١٫٥m'), 1500000);
  assert.equal(isNumericEntry('١٢٣٤'), true);
  assert.equal(isNumericEntry('١٬٢٠٠٬٠٠٠'), true);
  assert.equal(isNumericEntry('abc'), false);
});

test('Unicode minus and dash signs are read as a leading minus', () => {
  assert.equal(parseNum('\u2212500'), -500);
  assert.equal(parseNum('\u2013500'), -500);
  assert.equal(parseNum('\u2014500'), -500);
  assert.equal(isNumericEntry('\u2212500'), true);
  assert.equal(isNumericEntry('abc'), false);
});
