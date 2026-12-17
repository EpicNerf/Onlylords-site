// Run: node --test tests/   (or: node tests/battle-engine.test.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../js/battle-engine.js');
const P = require('../js/presets.js');

const FORM = { inf: 'inf_phalanx', rng: 'rng_phalanx', cav: 'cav_phalanx' };
function stats(pct) { const typed = {}; for (const t of E.TYPES) typed[t] = { atk: pct, def: pct, hp: pct }; return { typed, army: { atk: 0, def: 0, hp: 0 } }; }
function pure(type, n, pct = 300, extra = {}) { const t = E.emptyTroops(); t[type][5] = n; return { troops: t, formation: FORM[type], stats: stats(pct), ...extra }; }

test('counter triangle: Infantry beats Ranged, Ranged beats Cavalry, Cavalry beats Infantry', () => {
  const pairs = [['inf', 'rng'], ['rng', 'cav'], ['cav', 'inf']];
  for (const [strong, weak] of pairs) {
    assert.equal(E.counterMultiplier(strong, weak), E.DEFAULT_PARAMS.counterBonus, strong + ' should counter ' + weak);
    assert.equal(E.counterMultiplier(weak, strong), E.DEFAULT_PARAMS.counteredPenalty, weak + ' should be countered by ' + strong);
    // Equal armies: the counter side must lose a smaller share and kill a bigger share, both as attacker and defender.
    const a = E.simulate({ attacker: pure(strong, 1e6), defender: pure(weak, 1e6, 300, { infirmaryCapacity: 1e6 }) });
    assert.ok(a.attacker.lossPct < a.defender.lossPct, strong + ' attacking ' + weak);
    assert.equal(a.counter.label, 'Counter Advantage');
    const b = E.simulate({ attacker: pure(weak, 1e6), defender: pure(strong, 1e6, 300, { infirmaryCapacity: 1e6 }) });
    assert.ok(b.attacker.lossPct > b.defender.lossPct, weak + ' attacking ' + strong);
    assert.equal(b.counter.label, 'Countered');
  }
  // Never backwards: infantry must NOT counter cavalry.
  assert.notEqual(E.counterMultiplier('inf', 'cav'), E.DEFAULT_PARAMS.counterBonus);
  assert.deepEqual(E.COUNTERS.inf, ['rng', 'siege']);
  assert.deepEqual(E.COUNTERS.rng, ['cav', 'siege']);
  assert.deepEqual(E.COUNTERS.cav, ['inf', 'siege']);
});

test('mirror matches are symmetric', () => {
  for (const t of ['inf', 'rng', 'cav']) {
    const r = E.simulate({ attacker: pure(t, 1e6), defender: pure(t, 1e6) });
    assert.ok(Math.abs(r.attacker.lossPct - r.defender.lossPct) < 1e-6);
    assert.equal(r.counter.label, 'Neutral');
  }
});

test('Army ATK stacks additively onto typed ATK (1370 + 409 = 1779)', () => {
  const s = { typed: { cav: { atk: 1370, def: 0, hp: 0 } }, army: { atk: 409, def: 10, hp: 20 } };
  const eff = E.effectiveBonuses(s);
  assert.equal(eff.cav.atk, 1779);
  assert.equal(eff.cav.def, 10);
  assert.equal(eff.inf.hp, 20);
  // bonus toggles only count when on
  s.bonuses = { skins: { on: true, atk: 5, def: 0, hp: 0 }, artifacts: { on: false, atk: 100, def: 0, hp: 0 } };
  assert.equal(E.effectiveBonuses(s).cav.atk, 1784);
  // and in battle: typed 1370 + army 409 behaves exactly like typed 1779
  const mk = (typed, army) => { const t = E.emptyTroops(); t.cav[5] = 1e6; return { troops: t, formation: 'cav_phalanx', stats: { typed: { cav: { atk: typed, def: 300, hp: 300 } }, army: { atk: army, def: 0, hp: 0 } } }; };
  const r1 = E.simulate({ attacker: mk(1370, 409), defender: pure('inf', 2e6) });
  const r2 = E.simulate({ attacker: mk(1779, 0), defender: pure('inf', 2e6) });
  assert.equal(r1.defender.losses.total, r2.defender.losses.total);
  assert.ok(r1.defender.losses.total > E.simulate({ attacker: mk(1370, 0), defender: pure('inf', 2e6) }).defender.losses.total);
});

test('phalanx frontline targeting: front type is hit first, back types untouched while front stands', () => {
  const def = E.emptyTroops(); def.inf[5] = 2e6; def.cav[5] = 1e6; def.rng[5] = 1e6;
  const att = E.emptyTroops(); att.cav[5] = 1e5;
  const r = E.simulate({ attacker: { troops: att, formation: 'cav_phalanx', stats: stats(300) }, defender: { troops: def, formation: 'inf_phalanx', stats: stats(300) } });
  assert.deepEqual(r.log[0].attackerHits, ['inf']);
  assert.ok(E.typeTotal(r.defender.losses, 'inf') > 0);
  assert.equal(E.typeTotal(r.defender.losses, 'cav'), 0);
  assert.equal(E.typeTotal(r.defender.losses, 'rng'), 0);
  // Ranged Phalanx puts Ranged in front
  const r2 = E.simulate({ attacker: { troops: att, formation: 'cav_phalanx', stats: stats(300) }, defender: { troops: def, formation: 'rng_phalanx', stats: stats(300) } });
  assert.deepEqual(r2.log[0].attackerHits, ['rng']);
  // Wedge: two types share the front
  const r3 = E.simulate({ attacker: { troops: att, formation: 'cav_phalanx', stats: stats(300) }, defender: { troops: def, formation: 'cav_wedge', stats: stats(300) } });
  assert.deepEqual(r3.log[0].attackerHits, ['cav', 'inf']);
  // Buffers: once a tiny front is wiped, the next layer is targeted
  const buf = E.emptyTroops(); buf.rng[1] = 5; buf.inf[1] = 5; buf.cav[5] = 1e6;
  const r4 = E.simulate({ attacker: { troops: buf, formation: 'rng_phalanx', stats: stats(300) }, defender: pure('inf', 1e6) });
  assert.deepEqual(r4.log[0].defenderHits, ['rng']);
  assert.deepEqual(r4.log[2].defenderHits, ['cav']);
});

test('formation layer order matches the wiki Army Lineup grids', () => {
  const order = (k) => E.FORMATIONS[k].layers.map(l => l.join('+')).join(' > ');
  assert.equal(order('inf_phalanx'), 'inf > cav > rng > siege');
  assert.equal(order('rng_phalanx'), 'rng > inf > cav > siege');
  assert.equal(order('cav_phalanx'), 'cav > rng > inf > siege');
  assert.equal(order('inf_wedge'), 'inf+rng > cav > siege');
  assert.equal(order('rng_wedge'), 'rng+cav > inf > siege');
  assert.equal(order('cav_wedge'), 'cav+inf > rng > siege');
});

test('infirmary overflow: open beds = capacity - current wounded, rest die as reds', () => {
  const losses = E.emptyTroops(); losses.inf[5] = 600000; losses.inf[4] = 400000; losses.total = 1000000;
  const s = E.splitWounded(losses, 900000, 200000, 'proportional');
  assert.equal(s.openBeds, 700000);
  assert.equal(s.woundedTotal, 700000);
  assert.equal(s.deadTotal, 300000);
  assert.equal(s.overflow, true);
  assert.equal(s.wounded.inf[5] + s.wounded.inf[4], 700000);
  assert.equal(s.wounded.inf[5], 420000);
  assert.equal(s.dead.inf[5] + s.dead.inf[4], 300000);
  const hi = E.splitWounded(losses, 900000, 200000, 'highTierFirst');
  assert.equal(hi.wounded.inf[5], 600000); assert.equal(hi.wounded.inf[4], 100000); assert.equal(hi.dead.inf[4], 300000);
  const fits = E.splitWounded(losses, 2e6, 0);
  assert.equal(fits.deadTotal, 0); assert.equal(fits.overflow, false); assert.equal(fits.bedsLeftAfter, 1e6);
  const full = E.splitWounded(losses, 500000, 900000); // already over capacity
  assert.equal(full.openBeds, 0); assert.equal(full.deadTotal, 1e6);
  // in a full sim: wounded + dead == defender losses, BURN when overflow and defender wiped
  const r = E.simulate({ attacker: pure('cav', 2375000, 1154), defender: pure('inf', 1.5e6, 300, { infirmaryCapacity: 1e6, currentWounded: 200000 }) });
  assert.equal(r.defender.infirmary.woundedTotal + r.defender.infirmary.deadTotal, r.defender.losses.total);
  assert.equal(r.verdict, 'BURN');
  assert.equal(r.defender.infirmary.woundedTotal, 800000);
  assert.equal(r.defender.infirmary.deadTotal, 700000);
  const r2 = E.simulate({ attacker: pure('cav', 2375000, 1154), defender: pure('inf', 1.5e6, 300, { infirmaryCapacity: 5e6 }) });
  assert.equal(r2.verdict, 'WIN (No Burn)');
});

test('walkback when the rally cannot clear the defender in time', () => {
  const r = E.simulate({ attacker: pure('inf', 2e5), defender: pure('rng', 2e6, 300, { infirmaryCapacity: 1e6 }) });
  assert.equal(r.winner, 'defender');
  assert.ok(['WALKBACK', 'ATTACKER WIPED'].includes(r.verdict));
  const m = E.simulate({ attacker: pure('inf', 1e6), defender: pure('inf', 1e6), params: { moraleBreakPct: 5 } });
  assert.equal(m.endedBy, 'attackerRetreat'); assert.equal(m.verdict, 'WALKBACK');
});

test('deterministic, repeatable output', () => {
  const input = { attacker: { troops: P.ARMY_PRESETS[0].build(), formation: 'rng_phalanx', stats: P.STAT_PROFILES.eric_cav_event.stats }, defender: { troops: P.ARMY_PRESETS[5].build(), formation: 'cav_wedge', stats: stats(400), infirmaryCapacity: 800000, currentWounded: 100000 } };
  const a = JSON.stringify(E.simulate(input)), b = JSON.stringify(E.simulate(JSON.parse(JSON.stringify(input))));
  assert.equal(a, b);
  const s1 = JSON.stringify(E.sweepFormations(input)), s2 = JSON.stringify(E.sweepFormations(input));
  assert.equal(s1, s2);
  assert.equal(E.sweepFormations(input).length, 6);
});

test('presets: sizes are exact, Eric cav stats match the recovered screenshot', () => {
  for (const p of P.ARMY_PRESETS) { const t = p.build(); const n = E.totalTroops(t); assert.ok(n > 0, p.key); }
  assert.equal(E.totalTroops(P.ARMY_PRESETS[0].build()), 2375000);
  assert.equal(E.totalTroops(P.buildArmy(2375000, { inf: 4, rng: 2, cav: 4 }, { 5: 0.6, 4: 0.4 })), 2375000);
  const t424 = P.buildArmy(1000000, { inf: 4, rng: 2, cav: 4 }, { 5: 1 });
  assert.equal(t424.inf[5], 400000); assert.equal(t424.rng[5], 200000); assert.equal(t424.cav[5], 400000);
  assert.equal(P.STAT_PROFILES.eric_cav_base.stats.typed.cav.atk, 367.01);
  assert.equal(P.STAT_PROFILES.eric_cav_event.stats.typed.cav.atk, 1153.83);
});

test('walk time: slowest troop sets march speed; Cav filler flagged vs Inf-speed fillers', () => {
  const t = E.emptyTroops(); t.cav[5] = 1000; t.inf[4] = 1;
  assert.deepEqual(E.slowestSpeed(t), { speed: 20, troop: { type: 'inf', tier: 4 } });
  const t1 = E.emptyTroops(); t1.cav[5] = 1000; t1.inf[1] = 5;
  assert.equal(E.slowestSpeed(t1).speed, 17); // T1 buffers do not slow T5 cav
  const res = E.classifyMarches([{ label: 'cav', tiles: 100, seconds: 170 }, { label: 'inf', tiles: 100, seconds: 270 }], { refSecPerTile: 1.7, refSpeed: 17 });
  assert.equal(res.rows[0].fasterThanInf, true);
  assert.equal(res.rows[1].fasterThanInf, false);
  assert.ok(res.rows[1].likely[0].includes('T5 Infantry'));
});

test('bad input never throws and yields sane verdicts', () => {
  assert.equal(E.simulate({ attacker: {}, defender: pure('inf', 10) }).verdict, 'No Attack');
  assert.equal(E.simulate({ attacker: pure('inf', 10), defender: {} }).verdict, 'Empty Target');
  const r = E.simulate({ attacker: { troops: { inf: { 5: '-50' }, cav: { 5: 'abc' } } }, defender: pure('inf', 10) });
  assert.equal(r.verdict, 'No Attack');
});
