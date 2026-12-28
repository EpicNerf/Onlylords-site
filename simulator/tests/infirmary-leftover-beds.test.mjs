import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

function grid(parts) {
  const g = { inf: {1:0,2:0,3:0,4:0,5:0}, rng: {1:0,2:0,3:0,4:0,5:0}, cav: {1:0,2:0,3:0,4:0,5:0}, siege: {1:0,2:0,3:0,4:0,5:0}, total: 0 };
  for (const [ty, ti, n] of parts) { g[ty][ti] = n; g.total += n; }
  return g;
}

test('proportional infirmary uses every open bed when losses exceed capacity', () => {
  const losses = grid([['inf', 2, 333], ['inf', 4, 1000], ['inf', 5, 2000], ['rng', 2, 777], ['cav', 2, 12], ['siege', 3, 4]]);
  const r = SC.splitInfirmary(losses, 1000, 0, 'proportional');
  assert.equal(r.woundedTotal, 1000);
  assert.equal(r.woundedTotal + r.deadTotal, losses.total);
});

test('high-tier-first infirmary uses every open bed when losses exceed capacity', () => {
  const losses = grid([['inf', 1, 10], ['inf', 2, 333], ['rng', 4, 50], ['cav', 5, 9], ['inf', 5, 2000]]);
  const r = SC.splitInfirmary(losses, 100, 0, 'highTierFirst');
  assert.equal(r.woundedTotal, 100);
  assert.equal(r.woundedTotal + r.deadTotal, losses.total);
});

test('high-tier-first shares beds equally across types in the same tier', () => {
  const losses = grid([['inf', 4, 600000], ['cav', 4, 500000], ['inf', 2, 2000000], ['cav', 2, 2000000]]);
  const r = SC.splitInfirmary(losses, 800000, 0, 'highTierFirst');
  assert.equal(r.wounded.inf[4], 400000);
  assert.equal(r.wounded.cav[4], 400000);
  assert.equal(r.wounded.inf[2], 0);
  assert.equal(r.wounded.cav[2], 0);
  assert.equal(r.woundedTotal, 800000);
});

test('high-tier-first gives a smaller type its full losses, then the rest to the larger type', () => {
  const losses = grid([['inf', 4, 600000], ['cav', 4, 300000], ['inf', 2, 2000000], ['cav', 2, 2000000]]);
  const r = SC.splitInfirmary(losses, 800000, 0, 'highTierFirst');
  assert.equal(r.wounded.cav[4], 300000);
  assert.equal(r.wounded.inf[4], 500000);
  assert.equal(r.wounded.inf[2], 0);
  assert.equal(r.woundedTotal, 800000);
});
