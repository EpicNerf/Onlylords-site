import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function load() {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const start = app.indexOf('function parseNum');
  const end = app.indexOf('function parseTime');
  return new Function(app.slice(start, end) + '; return { parseNum, isNumericEntry };')();
}

test('million word suffixes are read as millions', () => {
  const { parseNum, isNumericEntry } = load();
  for (const v of ['1.5 million', '1.5 millions', '1.5mil', '1.5 mln', '1.5 mio', '1,5 million']) {
    assert.equal(isNumericEntry(v), true, v);
    assert.equal(parseNum(v), 1500000, v);
  }
  assert.equal(parseNum('1.5m'), 1500000);
  assert.equal(parseNum('800k'), 800000);
  assert.equal(isNumericEntry('abc'), false);
  assert.equal(isNumericEntry('2kk'), false);
});
