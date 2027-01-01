import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('walk times accept a decimal comma in seconds', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('function parseTime'), app.indexOf('function getPath'));
  assert.match(body, /replace\(\/\(\\d\),\(\\d\)\/g, '\$1\.\$2'\)/);
});
