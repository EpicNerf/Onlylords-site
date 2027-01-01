import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Discord copy includes unrecognized and over-five familiar and hero warnings', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function summaryText'), app.indexOf('function copySummary'));
  assert.match(body, /Unrecognized name\(s\) not sent/);
  assert.match(body, /Only 5 are sent\. Not sent/);
  assert.match(body, /unrecognizedFamiliars/);
  assert.match(body, /ignoredHeroes/);
});
