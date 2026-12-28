import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SC = require(path.join(ROOT, 'js', 'lords-sim-client.js'));

// Fix #29: a castle trap tier above 60,000,000 is split into 3 slots and each slot is clamped to
// 20M by BattleSimDll, with no warning (90M T4 traps were simulated as 60M).
const apiRes = {
  ok: true, mode: 'castillo', seed: 1, winner: 'defender', resultado: 2, steps: 10,
  attacker: { sent: { total: 100 }, lost: { byTier: {} } },
  defender: { sent: { total: 100 }, lost: { byTier: {} } },
  wall: { startHp: 240000, endHp: 0, trapsStart: [0, 0, 0, 20000000, 0, 0, 0, 20000000, 0, 0, 0, 20000000], trapsEnd: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
};

test('castle trap tiers above 60M are reported as clamped', () => {
  const r = SC.toSimulatorResult(apiRes, { defender: {} }, { mode: 'castillo', wall: { hp: 240000, trapsT4: 90000000, trapsT2: 60000000 } });
  assert.deepEqual(r.clampedTraps, [{ tier: 4, requested: 90000000, sent: 60000000 }]);
  const ok = SC.toSimulatorResult(apiRes, { defender: {} }, { mode: 'castillo', wall: { hp: 240000, trapsT4: 60000000 } });
  assert.deepEqual(ok.clampedTraps, []);
  const campo = SC.toSimulatorResult(apiRes, { defender: {} }, { mode: 'campo', wall: { trapsT4: 90000000 } });
  assert.deepEqual(campo.clampedTraps, []);
  const slots = SC.toSimulatorResult(apiRes, { defender: {} }, { mode: 'castillo', wall: { traps: [0, 0, 0, 25000000] } });
  assert.deepEqual(slots.clampedTraps, [{ slot: 3, tier: 4, requested: 25000000, sent: 20000000 }]);
});
