import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

const stats = (v) => ({ army: { atk: v, def: v, hp: v }, typed: { inf: { atk: v, def: v, hp: v }, rng: { atk: v, def: v, hp: v }, cav: { atk: v, def: v, hp: v }, siege: { atk: 0, def: 0, hp: 0 } } });
const z = () => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
const input = {
  attacker: { troops: { inf: { ...z(), 4: 1000 }, rng: z(), cav: z(), siege: z() }, formation: 'inf_phalanx', stats: stats(300) },
  defender: { troops: { inf: { ...z(), 2: 1000 }, rng: z(), cav: z(), siege: z() }, formation: 'inf_phalanx', stats: stats(300) },
  params: {}
};

test('battle mode names are accepted regardless of case', () => {
  assert.equal(SC.buildPayload(input, { mode: 'CASTILLO', wall: { hp: 240000 } }).mode, 'castillo');
  assert.equal(SC.buildPayload(input, { mode: 'castle', wall: { hp: 240000 } }).mode, 'castillo');
  assert.equal(SC.buildPayload(input, { mode: 'WONDER' }).mode, 'wonder');
  assert.equal(SC.buildPayload(input, { mode: 'campo' }).mode, 'campo');
  assert.equal(SC.buildPayload(input, { mode: 'nope' }).mode, 'campo');
});
