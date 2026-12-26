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
