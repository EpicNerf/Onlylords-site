// Tests for the EXPERIMENTAL wonder squad mode. Also guards that model v1.1 is untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const E = require('../js/battle-engine.js');
const P = require('../js/presets.js');
const H = require('../js/heroes.js');
const W = require('../js/wonder-squad-engine.js');
const C = require('../js/wonder-claims.js');

const stats = () => JSON.parse(JSON.stringify(P.STAT_PROFILES.neutral_equal.stats));
const mix = { 5: 0.6, 4: 0.4 };
const d424 = (f) => ({ troops: P.buildArmy(4000000, { inf: 4, rng: 2, cav: 4 }, mix), formation: f || 'rng_phalanx', stats: stats() });
const a055 = () => ({ troops: P.buildArmy(3950000, { rng: 1, cav: 1 }, mix), buffers: { inf: { count: 50000, tier: 4 } }, formation: 'inf_wedge', stats: stats() });

test('model v1.1 engine file is unchanged (recorded SHA-256)', () => {
  const h = crypto.createHash('sha256').update(fs.readFileSync(new URL('../js/battle-engine.js', import.meta.url))).digest('hex');
  assert.equal(h, 'aae5753985ad37fd993f51cab3ae90377abb8d1528d4ded696ba57775996f437');
});

test('squad model is labeled experimental and not calibrated', () => {
  const r = W.simulate({ attacker: a055(), defender: d424() });
  assert.equal(r.experimental, true);
  assert.equal(r.calibrated, false);
  assert.match(r.label, /not calibrated/i);
});

test('each troop type is split into 4 squads; wedge front is 2 middle + 2 sides', () => {
  const r = W.simulate({ attacker: a055(), defender: d424() });
  for (const ty of ['inf', 'rng', 'cav']) assert.equal(r.defender.squads.filter((s) => s.type === ty).length, 4, ty);
  const w = W.simulate({ attacker: d424('inf_wedge'), defender: d424() });
  const front = w.attacker.squads.filter((s) => s.row === 0);
  assert.deepEqual(front.map((s) => s.type + '@' + s.lane).sort(), ['inf@1', 'inf@2', 'rng@0', 'rng@3']);
  const rw = W.simulate({ attacker: d424('rng_wedge'), defender: d424() }).attacker.squads.filter((s) => s.row === 0);
  assert.deepEqual(rw.map((s) => s.type + '@' + s.lane).sort(), ['cav@0', 'cav@3', 'rng@1', 'rng@2']);
});

test('squad troop counts add up to the entered troops plus buffers', () => {
  const a = a055();
  const r = W.simulate({ attacker: a, defender: d424() });
  assert.equal(r.attacker.squads.reduce((n, s) => n + s.start, 0), E.totalTroops(a.troops) + 50000);
  assert.equal(r.attacker.squads.filter((s) => s.buffer).length, 4);
});

test('a squad keeps its target until that target squad is dead (never retargets on partial damage)', () => {
  for (const c of C.evaluate()) for (const run of c.runs) {
    if (!run.result) continue;
    const res = run.result.squad;
    for (const e of res.retargetLog) {
      const row = res.timeline.find((w) => w.wave === e.wave);
      const old = row.squads.find((s) => s.id === e.oldTarget);
      assert.equal(old.alive, 0, c.id + ' ' + e.squad);
      assert.equal(e.reason, 'target squad died');
    }
  }
});

test('retarget tie-breaks are deterministic and there is no random option', () => {
  const input = { attacker: a055(), defender: d424() };
  assert.deepEqual(W.simulate(input).retargetLog, W.simulate(input).retargetLog);
  assert.ok(!/random/i.test(W.DEFAULT_OPTIONS.tieBreak));
  const src = fs.readFileSync(new URL('../js/wonder-squad-engine.js', import.meta.url), 'utf8');
  assert.ok(!/Math\.random|seed/i.test(src.replace(/not random|Never random|random option/gi, '')), 'no randomness in the engine');
});

test('055 side Ranged start on the defender side Ranged squads, two per side squad', () => {
  const r = W.simulate({ attacker: a055(), defender: d424() });
  const init = Object.fromEntries(r.initialTargets.map((t) => [t.squad, t.target]));
  const rng = r.attacker.squads.filter((s) => s.type === 'rng');
  assert.equal(rng.length, 4);
  const targets = rng.map((s) => init[s.id]).sort();
  assert.deepEqual(targets, ['D-Rng1', 'D-Rng1', 'D-Rng4', 'D-Rng4']);
});

test('defender heroes add stats through the same hero tables as the attacker', () => {
  const roster = { oath_keeper: { grade: 5 }, berserker: { grade: 5 } };
  const def = { ...d424(), heroes: { lineup: ['oath_keeper', 'berserker'], roster } };
  const withH = W.simulate({ attacker: a055(), defender: def });
  const noH = W.simulate({ attacker: a055(), defender: d424() });
  const bonus = H.lineupBonuses([H.normalizeHero({ id: 'oath_keeper', grade: 5 }), H.normalizeHero({ id: 'berserker', grade: 5 })]);
  assert.deepEqual(withH.defender.heroBonus, bonus);
  assert.equal(withH.defender.heroCounts.inf, 2);
  assert.ok(withH.defender.lossPct < noH.defender.lossPct, 'defender heroes reduce defender losses');
  assert.ok(withH.attacker.lossPct > noH.attacker.lossPct, 'defender heroes raise attacker losses');
});

test('familiar procs use wiki thresholds with the right basis, and are logged only', () => {
  const a = { ...a055(), familiars: ['blackwing', 'hell_drider', 'goblin', 'trickstar', 'gryphon'] };
  const d = { ...d424(), familiars: ['hoarder', 'saberfang', 'snow_beast', 'frostwing', 'jade_wyrm', 'tempestite'] };
  const r = W.simulate({ attacker: a, defender: d });
  const plain = W.simulate({ attacker: a055(), defender: d424() });
  assert.deepEqual(r.attacker.losses, plain.attacker.losses, 'familiar procs do not change losses');
  assert.deepEqual(r.retargetLog, plain.retargetLog, 'familiar procs do not change retargets');
  assert.ok(r.familiarEvents.length > 0);
  for (const e of r.familiarEvents) {
    const f = W.FAMILIARS[e.key];
    assert.equal(e.thresholdPct, f.pct);
    assert.equal(e.basis, f.basis === 'army' ? 'all own troops' : 'own ' + { inf: 'Inf', cav: 'Cav', rng: 'Rng' }[f.basis]);
    assert.ok(e.fallenPct + 1e-9 >= f.pct);
    assert.equal(e.applied, false);
    // it did not fire earlier than the wave it is logged on: previous wave was below threshold
    const prev = r.timeline.find((w) => w.wave === e.wave - 1);
    if (prev) {
      const side = e.side === 'attacker' ? r.attacker : r.defender;
      const ids = side.squads.filter((s) => f.basis === 'army' || s.type === f.basis);
      const start = ids.reduce((n, s) => n + s.start, 0);
      const alivePrev = prev.squads.filter((s) => ids.some((x) => x.id === s.id)).reduce((n, s) => n + s.alive, 0);
      assert.ok((start - alivePrev) / start * 100 < f.pct + 0.05, e.familiar + ' fired late or early');
    }
  }
  assert.equal(W.FAMILIARS.snow_beast.basis, 'rng');
  assert.equal(W.FAMILIARS.goblin.basis, 'cav');
  assert.equal(W.FAMILIARS.hell_drider.pct, 7);
});

test('fort boost (Comet, Rng DEF/HP) applies to the defender only', () => {
  const base = W.simulate({ attacker: a055(), defender: d424() });
  const sky = W.simulate({ attacker: a055(), defender: d424(), options: { fort: 'comet' } });
  assert.ok(sky.defender.lossPct < base.defender.lossPct);
});

test('claim register carries labels and sources, and section 7 actions are not during-battle actions', () => {
  assert.ok(C.CLAIMS.length >= 10);
  for (const c of C.CLAIMS) { assert.ok(c.label && c.source && c.predicts, c.id); }
  const p = C.CLAIMS.find((c) => c.id === 'P01');
  assert.equal(p.notSimulated, true);
  assert.match(p.source, /Playbook 7/);
});

test('compare() leaves model v1.1 results identical to calling it directly', () => {
  const a = a055(), d = d424();
  const troops = E.normalizeTroops(a.troops); troops.inf[4] += 50000;
  const direct = E.simulate({ attacker: { troops, formation: a.formation, stats: a.stats }, defender: { troops: d.troops, formation: d.formation, stats: d.stats } });
  const cmp = W.compare({ attacker: a, defender: d });
  assert.equal(cmp.v11.verdict, direct.verdict);
  assert.equal(cmp.v11.attackerLossPct, direct.attacker.lossPct);
  assert.equal(cmp.v11.defenderLossPct, direct.defender.lossPct);
});

test('winnerRule: lower loss % proxy vs wipe_only on recorded Wonder/Fort video examples', () => {
  function troops(spec) {
    const t = E.emptyTroops();
    for (const [ty, tiers] of Object.entries(spec)) {
      for (const [ti, n] of Object.entries(tiers)) t[ty][ti] = n;
    }
    return t;
  }
  function eqStats(pct) {
    const typed = {};
    for (const t of ['inf', 'rng', 'cav', 'siege']) typed[t] = { atk: pct, def: pct, hp: pct };
    return { typed, army: { atk: 0, def: 0, hp: 0 } };
  }

  // Recorded video reports (stats not shown in videos; tested at equal 300% stats).
  const recorded = [
    {
      name: 'Baseline Citadel 3 (CORDOBA BR, both Rng Phx, video: attacker won)',
      af: 'rng_phalanx', df: 'rng_phalanx', videoWinner: 'attacker', expectLossPct: 'attacker',
      attacker: troops({ inf: { 5: 1259430, 4: 207871 }, rng: { 5: 836650, 4: 98225 }, cav: { 5: 1541019, 4: 176805 } }),
      defender: troops({ inf: { 5: 504750, 4: 266751 }, rng: { 5: 619076, 4: 356106 }, cav: { 5: 1109551, 4: 512967 } }),
    },
    {
      name: 'SpartiYT KW Ten vs Base (both Rng Wedge, video: defender held)',
      af: 'rng_wedge', df: 'rng_wedge', videoWinner: 'defender', expectLossPct: 'defender',
      attacker: troops({ inf: { 5: 88, 4: 88, 3: 88 }, rng: { 5: 88, 3: 88 }, cav: { 5: 1575968, 4: 2443503, 3: 88 }, siege: { 4: 5000 } }),
      defender: troops({ inf: { 5: 750488, 4: 548000 }, rng: { 5: 763381, 4: 611009 }, cav: { 5: 495138, 4: 835483 }, siege: { 4: 1501 } }),
    },
    {
      name: 'SpartiYT wiico vs Nash Baron Storm (both Rng Phx, video: defender held)',
      af: 'rng_phalanx', df: 'rng_phalanx', videoWinner: 'defender', expectLossPct: 'defender',
      attacker: troops({ inf: { 5: 560002, 4: 844893, 3: 5 }, rng: { 5: 250000, 4: 503134 }, cav: { 5: 923998, 4: 851123 }, siege: { 4: 1002 } }),
      defender: troops({ inf: { 5: 881411, 4: 753750 }, rng: { 5: 824417, 4: 763750 }, cav: { 5: 586916, 4: 213752 }, siege: { 4: 1000 } }),
    },
    {
      name: 'SpartiYT bVier vs KillerDoll Baron Storm (both Rng Phx, video: attacker won)',
      af: 'rng_phalanx', df: 'rng_phalanx', videoWinner: 'attacker', expectLossPct: 'attacker',
      attacker: troops({ inf: { 5: 1075734, 4: 568889, 3: 10 }, rng: { 5: 448324, 4: 303976, 3: 10 }, cav: { 5: 1073289, 4: 554753, 3: 10 } }),
      defender: troops({ inf: { 5: 1018841, 4: 433347 }, rng: { 5: 771174, 4: 417773 }, cav: { 5: 860642, 4: 486437 }, siege: { 4: 7 } }),
    },
    {
      name: 'SpartiYT Woody vs Nash Base (both Rng Phx, video: attacker won; equal stats still lean defender)',
      af: 'rng_phalanx', df: 'rng_phalanx', videoWinner: 'attacker', expectLossPct: 'defender',
      attacker: troops({ inf: { 5: 887161, 4: 753559, 3: 5 }, rng: { 5: 882501, 4: 650174 }, cav: { 5: 456836, 4: 394266 }, siege: { 4: 501 } }),
      defender: troops({ inf: { 5: 1131132, 4: 497208 }, rng: { 5: 476734, 4: 246272 }, cav: { 5: 1267425, 4: 404186 }, siege: { 4: 2039 } }),
    },
    {
      name: 'SpartiYT Bright Fort (Rng Phx vs Inf Phx, video: attacker won; equal stats still lean defender)',
      af: 'rng_phalanx', df: 'inf_phalanx', videoWinner: 'attacker', expectLossPct: 'defender',
      attacker: troops({ inf: { 5: 520000, 4: 798501 }, rng: { 5: 277901, 4: 393000 }, cav: { 5: 785128, 4: 1116871 }, siege: { 4: 1500 } }),
      defender: troops({ inf: { 5: 247216, 4: 1321236, 3: 88 }, rng: { 5: 248690, 4: 1272867, 3: 88 }, cav: { 5: 552736, 4: 376991, 3: 88 }, siege: { 4: 5000 } }),
    },
  ];

  let lossPctMatches = 0;
  let wipeOnlyMatches = 0;
  for (const f of recorded) {
    const base = {
      attacker: { troops: f.attacker, formation: f.af, stats: eqStats(300) },
      defender: { troops: f.defender, formation: f.df, stats: eqStats(300) },
    };
    // Normal castle/rally engine (v1.1) must remain unchanged (WALKBACK / defender on time).
    const v11 = E.simulate(base);
    assert.equal(v11.winner, 'defender', f.name + ' v1.1 winner');
    assert.equal(v11.verdict, 'WALKBACK', f.name + ' v1.1 verdict');

    const rLoss = W.simulate({ ...base, options: { fort: 'none', winnerRule: 'loss_pct' } });
    assert.equal(rLoss.endedBy, 'time', f.name + ' endedBy');
    assert.equal(rLoss.winnerRule, 'loss_pct');
    assert.equal(rLoss.winnerBasis, 'lower_loss_pct_on_time');
    assert.equal(rLoss.winner, f.expectLossPct, f.name + ' loss_pct winner');
    assert.ok(rLoss.assumptions.some((a) => /uncalibrated Wonder proxy/i.test(a)));
    if (rLoss.winner === f.videoWinner) lossPctMatches++;

    const rWipe = W.simulate({ ...base, options: { fort: 'none', winnerRule: 'wipe_only' } });
    assert.equal(rWipe.endedBy, 'time');
    assert.equal(rWipe.winnerRule, 'wipe_only');
    assert.equal(rWipe.winnerBasis, 'defender_holds_on_time');
    assert.equal(rWipe.winner, 'defender', f.name + ' wipe_only winner');
    if (rWipe.winner === f.videoWinner) wipeOnlyMatches++;
  }
  assert.equal(wipeOnlyMatches, 2, 'wipe_only only matches the 2 defender-hold examples');
  assert.equal(lossPctMatches, 4, 'loss_pct matches 4 of 6 recorded examples at equal stats');
});
