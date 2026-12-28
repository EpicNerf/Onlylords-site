import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const H = require(path.join(ROOT, 'js', 'heroes.js'));

// Fix #28: default BattleSimDll lineup ranking evaluated only the top 15 Legacy JS pre-screen
// candidates, which missed the DLL-best lineup (pre-screen position 66 of 126 on a 424 Wonder test).
test('rankLineupsWithBattleSim evaluates up to 80 pre-screened candidates by default', async () => {
  const names = ['Rose Knight', 'Child of Light', 'Lore Weaver', 'Watcher', 'Snow Queen', 'Demon Slayer', 'Storm Fox', 'Oath Keeper', 'Tracker', 'Barbarian'];
  const roster = names.map((n, i) => H.normalizeHero({ name: n, grade: 3 + (i % 3) }));
  const stats = { army: { atk: 250, def: 250, hp: 250 }, typed: { inf: { atk: 450, def: 270, hp: 270 }, rng: { atk: 450, def: 270, hp: 270 }, cav: { atk: 450, def: 270, hp: 270 }, siege: { atk: 0, def: 0, hp: 0 } } };
  const input = {
    attacker: { troops: { inf: { 4: 380000, 5: 570000 }, rng: { 4: 190000, 5: 285000 }, cav: { 4: 380000, 5: 570000 }, siege: {} }, formation: 'rng_phalanx', stats },
    defender: { troops: { inf: { 4: 380000, 5: 570000 }, rng: { 4: 380000, 5: 570000 }, cav: { 4: 190000, 5: 285000 }, siege: {} }, formation: 'rng_phalanx', stats, infirmaryCapacity: 600000 },
    params: {}
  };
  let calls = 0;
  const fake = { async simulateRemote(simIn, opts) { calls++; return { result: { winner: 'attacker', verdict: 'WONDER CAPTURED', mode: opts.mode, seed: 1, attacker: { losses: { total: 400000 } }, defender: { losses: { total: 1500000 + calls } } } }; } };
  const out = await H.rankLineupsWithBattleSim(roster, input, fake, { mode: 'wonder', seed: 1 }, { mode: 'wonder' });
  const candidates = H.suggestLineups(roster, input, { mode: 'wonder', includeHeroSkills: true }).length;
  assert.ok(candidates > 15, 'scenario has more than 15 candidates: ' + candidates);
  assert.equal(out.evaluatedCount, Math.min(80, candidates));
  const out15 = await H.rankLineupsWithBattleSim(roster, input, fake, { mode: 'wonder', seed: 1 }, { mode: 'wonder', maxDllCandidates: 15 });
  assert.equal(out15.evaluatedCount, 15, 'explicit caller limit still honored');
});
