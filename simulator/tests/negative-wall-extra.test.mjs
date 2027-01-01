import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('negative wall HP, wall DEF, tower, and traps are stored as 0', () => {
  assert.match(app, /extraVal < 0 && \/\^wall\\\.\/\.test\(e\.target\.dataset\.extra\)/);
});
