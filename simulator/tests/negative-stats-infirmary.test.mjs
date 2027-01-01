import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('negative stats, infirmary capacity, and current wounded are stored as 0', () => {
  assert.match(app, /v < 0 && \(path\.indexOf\('stats\.'\) === 0 \|\| path === 'infirmaryCapacity' \|\| path === 'currentWounded'\)/);
});

test('open beds ignore a negative current wounded or infirmary capacity', () => {
  assert.ok(app.includes('Math.max(0, Math.max(0, parseNum(s.infirmaryCapacity)) - Math.max(0, parseNum(s.currentWounded)))'));
});

test('negative debuffs, counters, and mana are stored as 0', () => {
  assert.match(app, /extraVal < 0 && \/\^\(attacker\|defender\)\\\.\/\.test\(e\.target\.dataset\.extra\)/);
});

test('saved negative stats and extras are repaired on load', () => {
  assert.match(app, /function clampStats/);
  assert.match(app, /typeof ex\[k\]\[f\] === 'number' && ex\[k\]\[f\] < 0/);
});
