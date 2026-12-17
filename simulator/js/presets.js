/*!
 * OnlyLords — presets.js
 * Stat profiles and army presets. Eric's numbers come from his own stat screenshots (chat 09, 2025-10-07).
 * Composition ratios are Inf : Ranged : Cav (e.g. 424 = 40% Inf / 20% Ranged / 40% Cav) — editable, confirm with guild usage.
 */
(function (root) {
  'use strict';

  function typedAll(atk, def, hp) {
    return { inf: { atk: atk, def: def, hp: hp }, rng: { atk: atk, def: def, hp: hp }, cav: { atk: atk, def: def, hp: hp }, siege: { atk: 0, def: 0, hp: 0 } };
  }
  function noBonuses() {
    return { skins: { on: false, atk: 0, def: 0, hp: 0 }, artifacts: { on: false, atk: 0, def: 0, hp: 0 }, familiars: { on: false, atk: 0, def: 0, hp: 0 } };
  }

  // Stat profiles: typed % are the totals shown on the in-game stats screen.
  var STAT_PROFILES = {
    eric_cav_base: {
      name: "Eric — Cav (base)",
      source: 'chat 09 stat screenshot: Cav ATK +367.01%, DEF +355.15%, HP +414.89%',
      stats: { typed: { inf: { atk: 0, def: 0, hp: 0 }, rng: { atk: 0, def: 0, hp: 0 }, cav: { atk: 367.01, def: 355.15, hp: 414.89 }, siege: { atk: 0, def: 0, hp: 0 } }, army: { atk: 0, def: 0, hp: 0 }, bonuses: noBonuses() }
    },
    eric_cav_event: {
      name: "Eric — Cav (event buffs)",
      source: 'chat 09 stat screenshot: Cav ATK +1153.83%, DEF +589.36%, HP +578.3%',
      stats: { typed: { inf: { atk: 0, def: 0, hp: 0 }, rng: { atk: 0, def: 0, hp: 0 }, cav: { atk: 1153.83, def: 589.36, hp: 578.3 }, siege: { atk: 0, def: 0, hp: 0 } }, army: { atk: 0, def: 0, hp: 0 }, bonuses: noBonuses() }
    },
    example_trap_400: {
      name: 'Example trap (400% all) — replace with scout',
      source: 'Example values only. Replace with numbers from a scout report.',
      stats: { typed: typedAll(400, 400, 400), army: { atk: 0, def: 0, hp: 0 }, bonuses: noBonuses() }
    },
    example_mid_250: {
      name: 'Example mid account (250% all)',
      source: 'Example values only.',
      stats: { typed: typedAll(250, 250, 250), army: { atk: 0, def: 0, hp: 0 }, bonuses: noBonuses() }
    },
    blank: {
      name: 'Blank (0%)',
      source: 'All zero.',
      stats: { typed: typedAll(0, 0, 0), army: { atk: 0, def: 0, hp: 0 }, bonuses: noBonuses() }
    }
  };

  var SIZES = [
    { key: '200k', label: '200k', n: 200000 },
    { key: '500k', label: '500k', n: 500000 },
    { key: '1m', label: '1M', n: 1000000 },
    { key: '1.5m', label: '1.5M', n: 1500000 },
    { key: '2.375m', label: '2.375M (full rally)', n: 2375000 }
  ];

  // Inf : Ranged : Cav
  var COMPOSITIONS = [
    { key: 'inf', label: 'Pure Inf', ratio: { inf: 1, rng: 0, cav: 0 } },
    { key: 'rng', label: 'Pure Ranged', ratio: { inf: 0, rng: 1, cav: 0 } },
    { key: 'cav', label: 'Pure Cav', ratio: { inf: 0, rng: 0, cav: 1 } },
    { key: '311', label: '311 (3:1:1)', ratio: { inf: 3, rng: 1, cav: 1 } },
    { key: '424', label: '424 (4:2:4)', ratio: { inf: 4, rng: 2, cav: 4 } },
    { key: '442', label: '442 (4:4:2)', ratio: { inf: 4, rng: 4, cav: 2 } }
  ];

  var TIER_MIXES = [
    { key: '60t5_40t4', label: '60% T5 / 40% T4', mix: { 5: 0.6, 4: 0.4 } },
    { key: '60t4_40t2', label: '60% T4 / 40% T2', mix: { 4: 0.6, 2: 0.4 } },
    { key: '100t5', label: '100% T5', mix: { 5: 1 } },
    { key: '100t4', label: '100% T4', mix: { 4: 1 } }
  ];

  function emptyTroops() {
    var t = {};
    ['inf', 'rng', 'cav', 'siege'].forEach(function (ty) { t[ty] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; });
    return t;
  }

  // Build troops from size + composition + tier mix. Rounds deterministically so totals match exactly.
  function buildArmy(total, ratio, mix) {
    var t = emptyTroops();
    var cells = [];
    var rs = (ratio.inf || 0) + (ratio.rng || 0) + (ratio.cav || 0);
    var ms = 0; Object.keys(mix).forEach(function (k) { ms += mix[k]; });
    if (!rs || !ms || total <= 0) return t;
    ['inf', 'rng', 'cav'].forEach(function (ty) {
      Object.keys(mix).forEach(function (ti) {
        var exact = total * ((ratio[ty] || 0) / rs) * (mix[ti] / ms);
        cells.push({ ty: ty, ti: ti, exact: exact, val: Math.floor(exact) });
      });
    });
    var sum = cells.reduce(function (a, c) { return a + c.val; }, 0);
    cells.slice().sort(function (a, b) { return (b.exact - b.val) - (a.exact - a.val); }).forEach(function (c) { if (sum < total && c.exact > 0) { c.val++; sum++; } });
    cells.forEach(function (c) { t[c.ty][c.ti] += c.val; });
    return t;
  }

  // Ready-made rallies and traps.
  var ARMY_PRESETS = [
    {
      key: 'eric_cav_blast', side: 'attacker', name: "Eric's Cav Blast (event)",
      note: '2.375M, 60% T5 / 40% T4 Cav + 5 T1 Inf and 5 T1 Ranged buffers in Ranged Phalanx so the enemy hits the buffers first (wiki lineup tip). T1 buffers walk faster than T5 Cav, so they never slow the march.',
      formation: 'rng_phalanx', profile: 'eric_cav_event',
      build: function () { var t = emptyTroops(); t.cav[5] = 1425000; t.cav[4] = 949990; t.inf[1] = 5; t.rng[1] = 5; return t; }
    },
    {
      key: 'eric_cav_blast_base', side: 'attacker', name: "Eric's Cav Blast (base stats)",
      note: 'Same rally with base (non-event) Cav stats.',
      formation: 'rng_phalanx', profile: 'eric_cav_base',
      build: function () { var t = emptyTroops(); t.cav[5] = 1425000; t.cav[4] = 949990; t.inf[1] = 5; t.rng[1] = 5; return t; }
    },
    { key: 'inf_trap', side: 'defender', name: 'Inf Trap 2M (Inf Phalanx)', formation: 'inf_phalanx', profile: 'example_trap_400', build: function () { return buildArmy(2000000, { inf: 1 }, { 5: 0.6, 4: 0.4 }); } },
    { key: 'rng_trap', side: 'defender', name: 'Ranged Trap 2M (Ranged Phalanx)', formation: 'rng_phalanx', profile: 'example_trap_400', build: function () { return buildArmy(2000000, { rng: 1 }, { 5: 0.6, 4: 0.4 }); } },
    { key: 'cav_trap', side: 'defender', name: 'Cav Trap 2M (Cav Phalanx)', formation: 'cav_phalanx', profile: 'example_trap_400', build: function () { return buildArmy(2000000, { cav: 1 }, { 5: 0.6, 4: 0.4 }); } },
    { key: '424_trap', side: 'defender', name: '424 Trap 2M (Cav Wedge)', formation: 'cav_wedge', profile: 'example_trap_400', build: function () { return buildArmy(2000000, { inf: 4, rng: 2, cav: 4 }, { 5: 0.6, 4: 0.4 }); } }
  ];

  var api = { STAT_PROFILES: STAT_PROFILES, SIZES: SIZES, COMPOSITIONS: COMPOSITIONS, TIER_MIXES: TIER_MIXES, ARMY_PRESETS: ARMY_PRESETS, buildArmy: buildArmy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OnlyLordsPresets = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
