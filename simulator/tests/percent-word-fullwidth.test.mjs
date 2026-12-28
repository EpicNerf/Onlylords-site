import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('fullwidth percent and percent words are read as stats', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function parseTime'));
  const { parseNum, isNumericEntry } = new Function(body + '; return { parseNum, isNumericEntry };')();
  for (const v of ['450 percent', '450pct', '450％', '450%']) {
    assert.equal(isNumericEntry(v), true, v);
    assert.equal(parseNum(v), 450, v);
  }
  assert.equal(parseNum('1.5 million'), 1500000);
  assert.equal(isNumericEntry('abc'), false);
});
