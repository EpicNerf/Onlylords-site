import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SC = require(path.join(ROOT, 'js', 'lords-sim-client.js'));
const H = require(path.join(ROOT, 'js', 'heroes.js'));
const fs = require('node:fs');

const DEC24_INPUT = {
  attacker: {
    troops: {
      inf: { 1: 0, 2: 0, 3: 0, 4: 68418, 5: 0 },
      rng: { 1: 0, 2: 0, 3: 0, 4: 112210, 5: 0 },
      cav: { 1: 0, 2: 0, 3: 0, 4: 81372, 5: 0 },
      siege: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    },
    formation: 'rng_phalanx',
    stats: {
      typed: {
        inf: { atk: 838.98, def: 556.9, hp: 550.54 },
        rng: { atk: 790.86, def: 503.15, hp: 532.48 },
        cav: { atk: 723.77, def: 496.82, hp: 509.75 },
        siege: { atk: 195.17, def: 203.26, hp: 200.0 },
      },
      army: { atk: 298.9, def: 281.65, hp: 489.83 },
      bonuses: {},
    },
  },
  defender: {
    troops: {
      inf: { 1: 0, 2: 0, 3: 0, 4: 80361, 5: 0 },
      rng: { 1: 0, 2: 0, 3: 0, 4: 81356, 5: 0 },
      cav: { 1: 0, 2: 0, 3: 0, 4: 100283, 5: 0 },
      siege: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    },
    formation: 'rng_wedge',
    stats: {
      typed: {
        inf: { atk: 702.19, def: 376.32, hp: 405.23 },
        rng: { atk: 794.13, def: 368.68, hp: 388.1 },
        cav: { atk: 703.84, def: 356.57, hp: 349.57 },
        siege: { atk: 226.92, def: 188.92, hp: 187.0 },
      },
      army: { atk: 243.35, def: 235.0, hp: 458.95 },
      bonuses: {},
    },
    infirmaryCapacity: 200000,
    currentWounded: 0,
  },
  params: { attackerWoundedPct: 60, woundedPriority: 'proportional', walkbackWarnPct: 55 },
};

const DEC24_OPTS = {
  mode: 'campo',
  seed: 1,
  attacker: {
    leader: true,
    fury: false,
    rally: false,
    includeHeroSkills: true,
    heroes: [26, 30, 39, 24, 29],
    familiars: [50, 48, 43, 39, 36],
    debuffs: { atk: 10, def: 10, hp: 10 },
    counters: { inf: 60, rng: 60, cav: 60 },
    mana: { inf: 8, rng: 8, cav: 8 },
    famStats: [[30, 30, 30, 10], [30, 30, 30, 10], [30, 30, 30, 10]],
  },
  defender: {
    leader: true,
    fury: false,
    rally: false,
    includeHeroSkills: true,
    heroes: [42, 24, 39, 26, 38],
    familiars: [36, 35, 39, 43, 57],
    debuffs: { atk: 10, def: 10, hp: 10 },
    counters: { inf: 60, rng: 60, cav: 60 },
    mana: { inf: 8, rng: 8, cav: 8 },
    famStats: [[30, 30, 30, 10], [30, 30, 30, 10], [30, 30, 30, 10]],
  },
};

test('buildPayload maps OnlyLords simulator inputs cleanly for BattleSimDll', () => {
  const payload = SC.buildPayload(DEC24_INPUT, DEC24_OPTS);
  assert.equal(payload.mode, 'campo');
  assert.equal(payload.seed, 1);
  assert.equal(payload.attacker.formation, 'rng_phalanx');
  assert.equal(payload.defender.formation, 'rng_wedge');
  assert.equal(payload.attacker.troops.inf[4], 68418);
  assert.equal(payload.attacker.troops.rng[4], 112210);
  assert.equal(payload.attacker.troops.cav[4], 81372);
  assert.equal(payload.defender.troops.inf[4], 80361);
  assert.equal(payload.defender.troops.rng[4], 81356);
  assert.equal(payload.defender.troops.cav[4], 100283);
  assert.equal(payload.attacker.stats.typed.inf.atk, 838.98);
  assert.equal(payload.defender.stats.army.hp, 458.95);
  assert.deepEqual(payload.attacker.heroes.map((h) => h.id), [26, 30, 39, 24, 29]);
  assert.deepEqual(payload.defender.heroes.map((h) => h.id), [42, 24, 39, 26, 38]);
  assert.deepEqual(payload.attacker.familiars.map((f) => f.id), [50, 48, 43, 39, 36]);
  assert.deepEqual(payload.defender.familiars.map((f) => f.id), [36, 35, 39, 43, 57]);
  assert.deepEqual(payload.attacker.debuffs, { atk: 10, def: 10, hp: 10 });
  assert.deepEqual(payload.attacker.counters, { inf: 60, rng: 60, cav: 60 });
  assert.deepEqual(payload.attacker.mana, { inf: 8, rng: 8, cav: 8 });
  assert.deepEqual(payload.attacker.famStats, [[30, 30, 30, 10], [30, 30, 30, 10], [30, 30, 30, 10]]);
  assert.equal(payload.attacker.leader, true);
  assert.equal(payload.defender.leader, true);
});

test('default client endpoint is the live BattleSimDll server', () => {
  assert.equal(SC.DEFAULT_ENDPOINT, 'https://onlylords-sim-engine.fly.dev');
});

test('toSimulatorResult converts BattleSimDll response into OnlyLords result shape', () => {
  const fakeApi = {
    ok: true,
    engine: 'BattleSimDll',
    mode: 'campo',
    seed: 1,
    winner: 'attacker',
    resultado: 1,
    steps: 401,
    elapsedMs: 8.5,
    attacker: {
      sent: { total: 262000, byType: { inf: 68418, rng: 112210, cav: 81372, siege: 0 }, byTier: { inf: { 4: 68418 }, rng: { 4: 112210 }, cav: { 4: 81372 }, siege: {} } },
      lost: { total: 86364, byType: { inf: 0, rng: 86364, cav: 0, siege: 0 }, byTier: { inf: {}, rng: { 4: 86364 }, cav: {}, siege: {} } },
    },
    defender: {
      sent: { total: 262000, byType: { inf: 80361, rng: 81356, cav: 100283, siege: 0 }, byTier: { inf: { 4: 80361 }, rng: { 4: 81356 }, cav: { 4: 100283 }, siege: {} } },
      lost: { total: 122013, byType: { inf: 30539, rng: 81356, cav: 10118, siege: 0 }, byTier: { inf: { 4: 30539 }, rng: { 4: 81356 }, cav: { 4: 10118 }, siege: {} } },
    },
    trace: [[0, 0, 0, 0], [400, 86364, 122013, 3]],
    limits: [],
    unwired: [],
  };
  const r = SC.toSimulatorResult(fakeApi, DEC24_INPUT);
  assert.equal(r.isLordsSim, true);
  assert.equal(r.engine, 'BattleSimDll');
  assert.equal(r.winner, 'attacker');
  assert.equal(r.attacker.losses.total, 86364);
  assert.equal(r.attacker.losses.rng[4], 86364);
  assert.equal(r.defender.losses.total, 122013);
  assert.equal(r.defender.losses.inf[4], 30539);
  assert.equal(r.defender.losses.rng[4], 81356);
  assert.equal(r.defender.losses.cav[4], 10118);
});

test('imported per-hero Armaments are baked into BattleSimDll attacker stats only', () => {
  const profile = H.parseProfile({
    version: 1,
    stats: DEC24_INPUT.attacker.stats,
    heroes: [
      { id: 'lore_weaver', name: 'Lore Weaver', grade: 5, level: 60, armament: [{ label: 'Cav ATK', value: 12.5 }] },
      { id: 'rose_knight', name: 'Rose Knight', grade: 5, level: 60, armament: { totals: { 'Army HP': 4.5, 'Cavalry Max HP': 6 } } },
      { id: 'tracker', name: 'Tracker', grade: 5, level: 60, armament: [{ label: 'Ranged ATK', value: 20 }] }
    ]
  });
  const selected = H.lineupHeroes(profile.heroes, ['lore_weaver', 'rose_knight']);
  const attackerStats = H.attackerStatsForBattleSim(profile.stats, selected);
  const payload = SC.buildPayload({
    ...DEC24_INPUT,
    attacker: { ...DEC24_INPUT.attacker, stats: attackerStats }
  }, {
    mode: 'campo',
    seed: 1,
    attacker: {
      includeHeroSkills: true,
      heroes: selected.map((h) => ({ slug: h.id, name: h.name, grade: h.grade }))
    },
    defender: { heroes: [], includeHeroSkills: true }
  });
  assert.equal(payload.attacker.stats.typed.cav.atk, 723.77 + 12.5);
  assert.equal(payload.attacker.stats.army.hp, 489.83 + 4.5);
  assert.equal(payload.attacker.stats.typed.cav.hp, 509.75 + 6);
  assert.equal(payload.attacker.stats.typed.rng.atk, 790.86);
  assert.equal(payload.attacker.stats.army.atk, 298.9);
  assert.deepEqual(payload.attacker.heroes.map((h) => h.slug), ['lore_weaver', 'rose_knight']);
  assert.equal(payload.attacker.includeHeroSkills, true);
  assert.deepEqual(payload.defender.heroes, []);
  assert.equal(payload.defender.stats.typed.cav.atk, DEC24_INPUT.defender.stats.typed.cav.atk);
});

test('BattleSimDll payload maps saved grade 0 to Common, not Gold', () => {
  const payload = SC.buildPayload(DEC24_INPUT, {
    mode: 'campo',
    seed: 1,
    attacker: {
      includeHeroSkills: true,
      heroes: [
        { slug: 'lore_weaver', grade: 0 },
        { slug: 'songstress_of_the_sea', grade: 5 }
      ]
    },
    defender: { heroes: [], includeHeroSkills: true }
  });
  assert.equal(payload.attacker.heroes[0].s, 1);
  assert.equal(payload.attacker.heroes[1].s, 5);
});

test('public simulator sources do not fetch the private relay profile or embed a room code', () => {
  const files = ['js/app.js', 'js/heroes.js', 'js/lords-sim-client.js', 'index.html'];
  for (const file of files) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.equal(text.includes('/api/profile'), false, file + ' must not call /api/profile');
    assert.equal(/onlylords-warbot-relay\.fly\.dev/.test(text), false, file + ' must not contact the warbot relay');
    assert.equal(/room[_-]?code/i.test(text), false, file + ' must not mention a room code');
  }
});

test('toSimulatorResult labels 0-survivor defender hold as CAPPED, not WALKBACK', () => {
  const fakeCapped = {
    ok: true, engine: 'BattleSimDll', mode: 'campo', seed: 1,
    winner: 'defender', resultado: 2, steps: 220, elapsedMs: 6.2,
    attacker: {
      sent: { total: 500000, byType: { inf: 500000, rng: 0, cav: 0, siege: 0 }, byTier: { inf: { 5: 380000, 4: 120000 }, rng: {}, cav: {}, siege: {} } },
      lost: { total: 500000, byType: { inf: 500000, rng: 0, cav: 0, siege: 0 }, byTier: { inf: { 5: 380000, 4: 120000 }, rng: {}, cav: {}, siege: {} } },
    },
    defender: {
      sent: { total: 9300000, byType: { inf: 3100000, rng: 3100000, cav: 3100000, siege: 0 }, byTier: { inf: { 4: 600000, 2: 2500000 }, rng: { 4: 600000, 2: 2500000 }, cav: { 4: 600000, 2: 2500000 }, siege: {} } },
      lost: { total: 282684, byType: { inf: 282684, rng: 0, cav: 0, siege: 0 }, byTier: { inf: { 2: 282684 }, rng: {}, cav: {}, siege: {} } },
    },
    trace: [], limits: [], unwired: [],
  };
  const r = SC.toSimulatorResult(fakeCapped, DEC24_INPUT);
  assert.equal(r.winner, 'defender');
  assert.equal(r.verdict, 'CAPPED');
  assert.equal(r.attacker.survived, 0);
  assert.match(r.verdictDetail, /wiped|0 survivors/i);
});

test('toSimulatorResult uses WONDER CAPTURED and DEFENDER HOLDS in wonder mode', () => {
  const base = {
    ok: true, engine: 'BattleSimDll', mode: 'wonder', seed: 1, steps: 401, elapsedMs: 11.0,
    attacker: {
      sent: { total: 4000000, byType: { inf: 1600000, rng: 800000, cav: 1600000, siege: 0 }, byTier: { inf: { 5: 960000, 4: 640000 }, rng: { 5: 480000, 4: 320000 }, cav: { 5: 960000, 4: 640000 }, siege: {} } },
      lost: { total: 1500000, byType: { inf: 600000, rng: 300000, cav: 600000, siege: 0 }, byTier: { inf: { 4: 600000 }, rng: { 4: 300000 }, cav: { 4: 600000 }, siege: {} } },
    },
    defender: {
      sent: { total: 4000000, byType: { inf: 1600000, rng: 1600000, cav: 800000, siege: 0 }, byTier: { inf: { 5: 960000, 4: 640000 }, rng: { 5: 960000, 4: 640000 }, cav: { 5: 480000, 4: 320000 }, siege: {} } },
      lost: { total: 1400000, byType: { inf: 500000, rng: 500000, cav: 400000, siege: 0 }, byTier: { inf: { 4: 500000 }, rng: { 4: 500000 }, cav: { 4: 400000 }, siege: {} } },
    },
    trace: [], limits: [], unwired: [],
  };
  const rDef = SC.toSimulatorResult(Object.assign({}, base, { winner: 'defender', resultado: 2 }), DEC24_INPUT);
  assert.equal(rDef.verdict, 'DEFENDER HOLDS');
  const rAtk = SC.toSimulatorResult(Object.assign({}, base, { winner: 'attacker', resultado: 1 }), DEC24_INPUT);
  assert.equal(rAtk.verdict, 'WONDER CAPTURED');
});

test('describeCounter uses single-type wedge frontlines and skips empty troop layers', () => {
  const cavAtk = { inf: { 4: 0 }, rng: { 4: 0 }, cav: { 4: 1000000 }, siege: { 4: 0 } };
  const infAtk = { inf: { 4: 1000000 }, rng: { 4: 0 }, cav: { 4: 0 }, siege: { 4: 0 } };
  const fullDef = { inf: { 4: 500000 }, rng: { 4: 500000 }, cav: { 4: 500000 }, siege: { 4: 0 } };
  const zeroInfDef = { inf: { 4: 0 }, rng: { 4: 500000 }, cav: { 4: 500000 }, siege: { 4: 0 } };

  // Cav vs Inf Wedge = Counter Advantage (Inf front)
  const c1 = SC.describeCounter(cavAtk, fullDef, 'inf_wedge');
  assert.deepEqual(c1.defenderFront, ['inf']);
  assert.equal(c1.label, 'Counter Advantage');

  // Inf vs Inf Wedge = Neutral (Inf front, not Countered by Cav)
  const c2 = SC.describeCounter(infAtk, fullDef, 'inf_wedge');
  assert.deepEqual(c2.defenderFront, ['inf']);
  assert.equal(c2.label, 'Neutral');

  // Cav vs Rng Wedge = Countered (Rng front, not Mixed Front)
  const c3 = SC.describeCounter(cavAtk, fullDef, 'rng_wedge');
  assert.deepEqual(c3.defenderFront, ['rng']);
  assert.equal(c3.label, 'Countered');

  // Verified against live BattleSimDll: phalanxes engage Inf->Cav->Rng / Rng->Inf->Cav / Cav->Rng->Inf;
  // wedges engage Inf->Rng->Cav / Rng->Cav->Inf / Cav->Inf->Rng.
  const rngAtk = { inf: { 4: 0 }, rng: { 4: 1000000 }, cav: { 4: 0 }, siege: { 4: 0 } };
  const c4 = SC.describeCounter(rngAtk, zeroInfDef, 'inf_phalanx');
  assert.deepEqual(c4.defenderFront, ['cav']);
  assert.equal(c4.label, 'Counter Advantage');
  const c5 = SC.describeCounter(infAtk, zeroInfDef, 'inf_wedge');
  assert.deepEqual(c5.defenderFront, ['rng']);
  assert.equal(c5.label, 'Counter Advantage');
  const zeroRngDef = { inf: { 4: 500000 }, rng: { 4: 0 }, cav: { 4: 500000 }, siege: { 4: 0 } };
  assert.deepEqual(SC.describeCounter(cavAtk, zeroRngDef, 'rng_phalanx').defenderFront, ['inf']);
  assert.deepEqual(SC.describeCounter(rngAtk, zeroRngDef, 'rng_wedge').defenderFront, ['cav']);
  const zeroCavDef = { inf: { 4: 500000 }, rng: { 4: 500000 }, cav: { 4: 0 }, siege: { 4: 0 } };
  assert.deepEqual(SC.describeCounter(infAtk, zeroCavDef, 'cav_phalanx').defenderFront, ['rng']);
  assert.deepEqual(SC.describeCounter(cavAtk, zeroCavDef, 'cav_wedge').defenderFront, ['inf']);
});

test('parseFamiliarList and parseHeroList resolve aliases and flag unrecognized names', () => {
  const fams = SC.parseFamiliarList('Bon Appetit, Weevil, Helldrider, BW, FakeFam');
  assert.deepEqual(fams.items.map((x) => x.name), ['Bon Appeti', 'Evil Weevil', 'Hell Drider', 'Blackwing']);
  assert.deepEqual(fams.unrecognized, ['FakeFam']);

  const heroes = SC.parseHeroList('Big Guy, Songstress, Dreamwitch, Rose, FakeHero', 5);
  assert.deepEqual(heroes.items.map((x) => x.name), ['The Big Guy', 'Songstress of the Sea', 'Dream Witch', 'Rose Knight']);
  assert.deepEqual(heroes.unrecognized, ['FakeHero']);
});

test('buildPayload defaults blank castle Wall HP to 240000 while keeping explicit 0 as broken wall', () => {
  const pBlank = SC.buildPayload(DEC24_INPUT, { mode: 'castillo', wall: { hp: '', def: '', tower: '' } });
  assert.equal(pBlank.wall.hp, 240000);

  const pZero = SC.buildPayload(DEC24_INPUT, { mode: 'castillo', wall: { hp: 0, def: 0, tower: 0 } });
  assert.equal(pZero.wall.hp, 0);

  const pCustom = SC.buildPayload(DEC24_INPUT, { mode: 'castillo', wall: { hp: 500000, def: 300, tower: 0 } });
  assert.equal(pCustom.wall.hp, 500000);
});


test('toSimulatorResult: 0-troop castle wall hold/cap is not mislabeled Empty Target', () => {
  const input = {
    attacker: { troops: { inf: { 1: 10000 } }, formation: 'inf_phalanx', stats: {} },
    defender: { troops: {}, formation: 'inf_phalanx', stats: {}, infirmaryCapacity: 500000, currentWounded: 0 },
    params: { attackerWoundedPct: 60 }
  };
  const cappedWall = SC.toSimulatorResult({
    ok: true, mode: 'castillo', seed: 1, winner: 'defender', resultado: 2, steps: 20, elapsedMs: 12,
    attacker: { sent: { total: 10000 }, lost: { total: 10000, byTier: { inf: { 1: 10000 } } } },
    defender: { sent: { total: 0 }, lost: { total: 0, byTier: {} } },
    wall: { startHp: 500000, endHp: 500000, trapsStart: [0,0,0,80000,0,0,0,80000,0,0,0,80000], trapsEnd: [0,0,0,0,0,0,0,0,0,0,0,5] },
    trace: []
  }, input);
  assert.equal(cappedWall.winner, 'defender');
  assert.equal(cappedWall.verdict, 'CAPPED');

  const wallHeld = SC.toSimulatorResult({
    ok: true, mode: 'castillo', seed: 1, winner: 'defender', resultado: 2, steps: 40, elapsedMs: 12,
    attacker: { sent: { total: 10000 }, lost: { total: 0, byTier: {} } },
    defender: { sent: { total: 0 }, lost: { total: 0, byTier: {} } },
    wall: { startHp: 500000, endHp: 500000, trapsStart: Array(12).fill(0), trapsEnd: Array(12).fill(0) },
    trace: []
  }, input);
  assert.equal(wallHeld.winner, 'defender');
  assert.equal(wallHeld.verdict, 'WALL HOLDS');
});

test('toSimulatorResult flags BattleSimDll 20M per-cell troop clamping', () => {
  const input = {
    attacker: { troops: { rng: { 5: 1785677, 4: 976291 } }, formation: 'cav_wedge', stats: {} },
    defender: { troops: { cav: { 4: 1800000, 2: 29872702 } }, formation: 'inf_phalanx', stats: {}, infirmaryCapacity: 500000, currentWounded: 0 },
    params: { attackerWoundedPct: 60 }
  };
  const res = SC.toSimulatorResult({
    ok: true, mode: 'campo', seed: 1, winner: 'attacker', resultado: 1, steps: 100, elapsedMs: 30,
    attacker: { sent: { total: 2761968 }, lost: { total: 800000, byTier: { rng: { 5: 400000, 4: 400000 } } } },
    defender: { sent: { total: 21800000 }, lost: { total: 15000000, byTier: { cav: { 4: 900000, 2: 14100000 } } } },
    trace: []
  }, input);
  assert.equal(res.clampedTroops.length, 1);
  assert.equal(res.clampedTroops[0].side, 'defender');
  assert.equal(res.clampedTroops[0].type, 'cav');
  assert.equal(res.clampedTroops[0].tier, 2);
  assert.equal(res.clampedTroops[0].requested, 29872702);
  assert.equal(res.clampedTroops[0].sent, 20000000);
});

test('buildPayload converts castle trapsT1..T4 into 12-slot BattleSimDll trap array', () => {
  const input = {
    attacker: { troops: { inf: { 4: 100000 } }, formation: 'inf_phalanx', stats: {} },
    defender: { troops: { inf: { 4: 100000 } }, formation: 'inf_phalanx', stats: {} }
  };
  const p = SC.buildPayload(input, { mode: 'castillo', wall: { hp: 586193, trapsT4: 5701, trapsT3: 108393 } });
  assert.equal(p.wall.traps.length, 12);
  assert.equal(p.wall.traps.reduce((s, x) => s + x, 0), 5701 + 108393);
  assert.equal(p.wall.traps[2] + p.wall.traps[6] + p.wall.traps[10], 108393);
  assert.equal(p.wall.traps[3] + p.wall.traps[7] + p.wall.traps[11], 5701);
});

test('describeCounter matches BattleSimDll 2nd-layer engagement order across all 6 formations', () => {
  const att = { inf: { 4: 100000 } };
  const cases = [
    ['inf_phalanx', { rng: { 4: 1000 }, cav: { 4: 1000 } }, ['cav']],
    ['rng_phalanx', { inf: { 4: 1000 }, cav: { 4: 1000 } }, ['inf']],
    ['cav_phalanx', { inf: { 4: 1000 }, rng: { 4: 1000 } }, ['rng']],
    ['inf_wedge',   { rng: { 4: 1000 }, cav: { 4: 1000 } }, ['rng']],
    ['rng_wedge',   { inf: { 4: 1000 }, cav: { 4: 1000 } }, ['cav']],
    ['cav_wedge',   { inf: { 4: 1000 }, rng: { 4: 1000 } }, ['inf']],
  ];
  for (const [form, defTroops, expectedFront] of cases) {
    const c = SC.describeCounter(att, defTroops, form);
    assert.deepEqual(c.defenderFront, expectedFront, form + ' 2nd layer');
  }
});

test('FORM_LAYERS is exported and matches BattleSimDll 6-formation engagement order', () => {
  assert.ok(SC.FORM_LAYERS, 'FORM_LAYERS exported');
  assert.deepEqual(SC.FORM_LAYERS.inf_phalanx, [['inf'], ['cav'], ['rng'], ['siege']]);
  assert.deepEqual(SC.FORM_LAYERS.rng_phalanx, [['rng'], ['inf'], ['cav'], ['siege']]);
  assert.deepEqual(SC.FORM_LAYERS.cav_phalanx, [['cav'], ['rng'], ['inf'], ['siege']]);
  assert.deepEqual(SC.FORM_LAYERS.inf_wedge, [['inf'], ['rng'], ['cav'], ['siege']]);
  assert.deepEqual(SC.FORM_LAYERS.rng_wedge, [['rng'], ['cav'], ['inf'], ['siege']]);
  assert.deepEqual(SC.FORM_LAYERS.cav_wedge, [['cav'], ['inf'], ['rng'], ['siege']]);
});
