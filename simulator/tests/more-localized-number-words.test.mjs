import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Indonesian, Polish, Swedish, Russian, Romanian, and Hungarian million and thousand words are read', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function getPath'));
  const { parseNum, isNumericEntry } = new Function(body + '; return { parseNum, isNumericEntry };')();
  for (const [text, value] of [
    ['1.5 juta', 1500000],
    ['800 ribu', 800000],
    ['1.5 milion', 1500000],
    ['1.5 miliona', 1500000],
    ['1.5 milionów', 1500000],
    ['800 tysięcy', 800000],
    ['1.5 miljon', 1500000],
    ['1.5 miljoner', 1500000],
    ['800 tusen', 800000],
    ['1.5 млн', 1500000],
    ['800 тыс', 800000],
    ['1.5 milioane', 1500000],
    ['800 mii', 800000],
    ['1.5 millió', 1500000],
    ['800 ezer', 800000],
    ['1.5 milijon', 1500000],
    ['800 tisuća', 800000],
    ['1.5 millones', 1500000],
    ['800 mil', 800000000],
  ]) {
    assert.equal(isNumericEntry(text), true, text);
    assert.equal(parseNum(text), value, text);
  }
});
