/*!
 * OnlyLords — presets.js
 * Stat profiles and army presets.
 * 2026 war stats are Epic Nerf's leader-deployed numbers from the Nerf'd Warbook account.
 * Older Cav profiles are the Oct 2025 stat screenshots (chat 09, 2025-10-07).
 * Composition ratios are Inf : Rng : Cav (569 = 5 Inf / 6 Rng / 9 Cav = 25% / 30% / 45%).
 */
(function (root) {
  'use strict';

  var RATIO_ORDER = 'Inf : Rng : Cav';
  var DEFAULT_ATTACKER_PROFILE = 'nerf_mix_sep2026';
  var DEFAULT_ATTACKER_PRESET = 'nerf_mix_sep2026';

  function typedAll(atk, def, hp) {
    return { inf: { atk: atk, def: def, hp: hp }, rng: { atk: atk, def: def, hp: hp }, cav: { atk: atk, def: def, hp: hp }, siege: { atk: 0, def: 0, hp: 0 } };
  }
  function noBonuses() {
    return { skins: { on: false, atk: 0, def: 0, hp: 0 }, artifacts: { on: false, atk: 0, def: 0, hp: 0 }, familiars: { on: false, atk: 0, def: 0, hp: 0 } };
  }
  function typedStats(inf, rng, cav) {
    return {
      inf: { atk: inf.atk, def: inf.def, hp: inf.hp },
      rng: { atk: rng.atk, def: rng.def, hp: rng.hp },
      cav: { atk: cav.atk, def: cav.def, hp: cav.hp },
      siege: { atk: 0, def: 0, hp: 0 }
    };
  }

  // Stat profiles: typed % are the totals shown on the in-game stats screen.
  // Army % is separate and stacks on top of every type (leader deployed).
  var STAT_PROFILES = {
    nerf_mix_sep2026: {
      name: "Nerf's Mix (Sep 2026, Leader Deployed)",
      source: "Epic Nerf's account, Sep 2026, leader deployed. Typed % are the stat screen; Army % stacks on every type. Still editable.",
      stats: {
        typed: typedStats(
          { atk: 561.56, def: 732.89, hp: 616.72 },
          { atk: 956.81, def: 629.61, hp: 676.09 },
          { atk: 1287.48, def: 654.67, hp: 848.63 }
        ),
        army: { atk: 609.7, def: 541.7, hp: 864.16 },
        bonuses: noBonuses()
      }
    },
    nerf_cav_blast_jun2026: {
      name: "Nerf's Cav Blast (Jun 2026, Leader Deployed)",
      source: "Epic Nerf's account, Jun 2026, leader deployed. Cavalry is the blast line. Infantry and Ranged keep his June mix baseline (Inf 633.35/647.48/566.17, Rng 630.16/560.14/547.87), not a second blast build.",
      stats: {
        typed: typedStats(
          { atk: 633.35, def: 647.48, hp: 566.17 },
          { atk: 630.16, def: 560.14, hp: 547.87 },
          { atk: 1421.21, def: 671.16, hp: 803.07 }
        ),
        army: { atk: 385.5, def: 475.7, hp: 661.4 },
        bonuses: noBonuses()
      }
    },
    neutral_equal: {
      name: 'Neutral / Equal (300% all)',
      source: 'Equal ATK, DEF and HP on Infantry, Ranged and Cavalry for a clean comparison. Not a real account.',
      stats: { typed: typedAll(300, 300, 300), army: { atk: 0, def: 0, hp: 0 }, bonuses: noBonuses() }
    },
    eric_cav_base: {
      name: 'Nerf — Cav (base, Oct 2025)',
      source: 'chat 09 stat screenshot: Cav ATK +367.01%, DEF +355.15%, HP +414.89%',
      stats: { typed: { inf: { atk: 0, def: 0, hp: 0 }, rng: { atk: 0, def: 0, hp: 0 }, cav: { atk: 367.01, def: 355.15, hp: 414.89 }, siege: { atk: 0, def: 0, hp: 0 } }, army: { atk: 0, def: 0, hp: 0 }, bonuses: noBonuses() }
    },
    eric_cav_event: {
      name: 'Nerf — Cav (event buffs, Oct 2025)',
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

  // Inf : Rng : Cav. 569 is 5+6+9 = 20 parts → 25% / 30% / 45%.
  var COMPOSITIONS = [
    { key: 'inf', label: 'Pure Inf', ratio: { inf: 1, rng: 0, cav: 0 } },
    { key: 'rng', label: 'Pure Ranged', ratio: { inf: 0, rng: 1, cav: 0 } },
    { key: 'cav', label: 'Pure Cav', ratio: { inf: 0, rng: 0, cav: 1 } },
    { key: '311', label: '311 · 3 : 1 : 1', ratio: { inf: 3, rng: 1, cav: 1 } },
    { key: '424', label: '424 · 4 : 2 : 4', ratio: { inf: 4, rng: 2, cav: 4 } },
    { key: '442', label: '442 · 4 : 4 : 2', ratio: { inf: 4, rng: 4, cav: 2 } },
    { key: '569', label: '569 · 5 : 6 : 9 (25% / 30% / 45%)', ratio: { inf: 5, rng: 6, cav: 9 } },
    { key: '203050', label: '20/30/50 Walkback · 20 : 30 : 50', ratio: { inf: 20, rng: 30, cav: 50 } }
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

  function cavBlastTroops() {
    var t = emptyTroops();
    t.cav[5] = 1425000; t.cav[4] = 949990; t.inf[1] = 5; t.rng[1] = 5;
    return t;
  }

  // Ready-made rallies and traps.
  var ARMY_PRESETS = [
    {
      key: 'nerf_mix_sep2026', side: 'attacker', name: "Nerf's Mix (Sep 2026)",
      note: '2.375M full rally · 569 (25% Inf / 30% Rng / 45% Cav) · 60% T5 / 40% T4.',
      formation: 'cav_phalanx', profile: 'nerf_mix_sep2026',
      build: function () { return buildArmy(2375000, { inf: 5, rng: 6, cav: 9 }, { 5: 0.6, 4: 0.4 }); }
    },
    {
      key: 'nerf_cav_blast_jun2026', side: 'attacker', name: "Nerf's Cav Blast (Jun 2026)",
      note: '2.375M Cav + 5 T1 Inf and 5 T1 Ranged buffers in Ranged Phalanx. Inf and Ranged stay on the June mix baseline.',
      formation: 'rng_phalanx', profile: 'nerf_cav_blast_jun2026',
      build: cavBlastTroops
    },
    {
      key: 'eric_cav_blast', side: 'attacker', name: "Nerf's Cav Blast (event, Oct 2025)",
      note: '2.375M, 60% T5 / 40% T4 Cav + 5 T1 Inf and 5 T1 Ranged buffers in Ranged Phalanx so the enemy hits the buffers first (wiki lineup tip). T1 buffers walk faster than T5 Cav, so they never slow the march. Oct 2025 event Cav stats.',
      formation: 'rng_phalanx', profile: 'eric_cav_event',
      build: cavBlastTroops
    },
    {
      key: 'eric_cav_blast_base', side: 'attacker', name: "Nerf's Cav Blast (base stats, Oct 2025)",
      note: 'Same rally with base (non-event) Oct 2025 Cav stats.',
      formation: 'rng_phalanx', profile: 'eric_cav_base',
      build: cavBlastTroops
    },
    { key: 'inf_trap', side: 'defender', name: 'Inf Trap 2M (Inf Phalanx)', formation: 'inf_phalanx', profile: 'example_trap_400', build: function () { return buildArmy(2000000, { inf: 1 }, { 5: 0.6, 4: 0.4 }); } },
    { key: 'rng_trap', side: 'defender', name: 'Ranged Trap 2M (Ranged Phalanx)', formation: 'rng_phalanx', profile: 'example_trap_400', build: function () { return buildArmy(2000000, { rng: 1 }, { 5: 0.6, 4: 0.4 }); } },
    { key: 'cav_trap', side: 'defender', name: 'Cav Trap 2M (Cav Phalanx)', formation: 'cav_phalanx', profile: 'example_trap_400', build: function () { return buildArmy(2000000, { cav: 1 }, { 5: 0.6, 4: 0.4 }); } },
    { key: '424_trap', side: 'defender', name: '424 Trap 2M (Cav Wedge)', formation: 'cav_wedge', profile: 'example_trap_400', build: function () { return buildArmy(2000000, { inf: 4, rng: 2, cav: 4 }, { 5: 0.6, 4: 0.4 }); } }
  ];

  var api = {
    RATIO_ORDER: RATIO_ORDER,
    DEFAULT_ATTACKER_PROFILE: DEFAULT_ATTACKER_PROFILE,
    DEFAULT_ATTACKER_PRESET: DEFAULT_ATTACKER_PRESET,
    STAT_PROFILES: STAT_PROFILES,
    SIZES: SIZES,
    COMPOSITIONS: COMPOSITIONS,
    TIER_MIXES: TIER_MIXES,
    ARMY_PRESETS: ARMY_PRESETS,
    buildArmy: buildArmy
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OnlyLordsPresets = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
