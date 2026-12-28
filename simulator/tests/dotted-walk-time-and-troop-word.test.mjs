import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const numBody = app.slice(app.indexOf('function parseNum'), app.indexOf('function getPath'));
const { parseNum, isNumericEntry } = new Function(numBody + '; return { parseNum, isNumericEntry };')();
const timeBody = app.slice(app.indexOf('function parseTime'), app.indexOf('function getPath'));
const { parseTime } = new Function(timeBody + '; return { parseTime };')();

test('periods after abbreviated walk-time units inside the time are ignored', () => {
  assert.equal(parseTime('1 min. 30 sec.'), 90);
  assert.equal(parseTime('1 hr. 30 min.'), 5400);
  assert.equal(parseTime('2 mins. 5 secs.'), 125);
  assert.equal(parseTime('1.5 min.'), 90);
  assert.equal(parseTime('1:30.5'), 90.5);
});

test('a trailing troops or soldiers word and Indonesian rb are read', () => {
  assert.equal(parseNum('1.5M troops'), 1500000);
  assert.equal(isNumericEntry('800k soldiers'), true);
  assert.equal(parseNum('800k soldiers'), 800000);
  assert.equal(parseNum('800 rb'), 800000);
  assert.equal(isNumericEntry('abc'), false);
  assert.equal(parseNum('800 mil'), 800000000);
});
