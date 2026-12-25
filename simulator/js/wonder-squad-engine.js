/*!
 * OnlyLords — Nerf'd Warbook
 * wonder-squad-engine.js  (EXPERIMENTAL, NOT CALIBRATED)
 *
 * A separate squad model for Wonder fights, kept beside battle-engine.js (model v1.1).
 * It does not change battle-engine.js and is never used by the normal Simulator tab.
 *
 * What it borrows from model v1.1 (unchanged math):
 *   - base ATK/DEF/HP per troop and tier, additive stat stacking, counter multipliers,
 *     mitigation A / (A + defFactor * D), 14 waves (first hit at 1 s, then every 3 s),
 *     simultaneous damage.
 * What it changes: targeting only. Each troop type is split into squads, each squad locks
 * onto ONE enemy squad and keeps it until that squad is dead, then retargets.
 *
 * Evidence and guesses (see wonder-claims.js for sources):
 *   - 4 squads per troop type: wiki.
 *   - Wedge front = 2 middle + 2 sides (Inf Wedge: 2 Inf middle + 2 Rng sides, etc.): wiki.
 *   - Lock until the target squad is completely dead: creator consensus.
 *   - Retarget to the closest enemy squad, not random: creator consensus, with dissent
 *     (LoneVIBE describes a random pick; Crystal Briefs says distance is not the only factor).
 *   - GUESS: exact squad coordinates behind the front row, lane/row spacing, the gap
 *     between the two armies. IGG does not publish these.
 *   - GUESS: tie-break when two enemy squads are equally close (default: the one nearer the
 *     enemy's own front row, then the lower lane). Deterministic. Never random.
 *   - GUESS: a squad's first target is its closest enemy squad at the start.
 *   - GUESS: no movement. Ranged stopping at range and Inf/Cav walking forward are creator
 *     consensus, but speeds and ranges are unpublished, so positions stay at their start.
 *   - Familiars are army-level. Procs are logged as timeline events only; they do not change
 *     damage, targeting or retargets in this version.
 *
 * This is NOT a proven mimic of real Wonder fights. Checking retarget order needs battle
 * replays that show which squad hits which.
 *
 * Works as a browser classic <script> (window.OnlyLordsWonder) and as CommonJS (Node tests).
 */
(function (root) {
  'use strict';

  var E = root.OnlyLordsEngine || (typeof require === 'function' ? require('./battle-engine.js') : null);
  var H = root.OnlyLordsHeroes || (typeof require === 'function' ? (function () { try { return require('./heroes.js'); } catch (e) { return null; } })() : null);

  var VERSION = 'wonder-squad-0.1-experimental';
  var LABEL = 'Experimental, not calibrated. Not a proven mimic of real Wonder fights.';
  var TYPES = ['inf', 'rng', 'cav', 'siege'];
  var TIERS = [1, 2, 3, 4, 5];
  var SHORT = { inf: 'Inf', rng: 'Rng', cav: 'Cav', siege: 'Siege' };

  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // Fort boosts, Lords Mobile Wiki "Fort". Applied to the side holding the fort (the defender).
  var FORTS = {
    none:    { name: 'No fort boost', type: null },
    tempest: { name: 'Tempest Fort (Inf ATK +25%)', type: 'inf', atk: 25 },
    bright:  { name: 'Bright Fort (Cav ATK +25%)', type: 'cav', atk: 25 },
    frozen:  { name: 'Frozen Fort (Rng ATK +25%)', type: 'rng', atk: 25 },
    sky:     { name: 'Sky Fort (Inf DEF/HP +20%)', type: 'inf', def: 20, hp: 20 },
    lunar:   { name: 'Lunar Fort (Cav DEF/HP +20%)', type: 'cav', def: 20, hp: 20 },
    comet:   { name: 'Comet Fort (Rng DEF/HP +20%)', type: 'rng', def: 20, hp: 20 }
  };

  // Familiar army talents and trigger thresholds, Lords Mobile Wiki familiar pages (as recorded in the playbook).
  // basis 'army' = share of ALL your troops fallen; 'inf'/'cav'/'rng' = share of that troop type fallen.
  var FAMILIARS = {
    blackwing:  { name: 'Blackwing',  basis: 'army', pct: 4,  effect: 'nuke',   size: '600% hit (Lv10) on one of the largest enemy squads' },
    gargantua:  { name: 'Gargantua',  basis: 'army', pct: 4,  effect: 'nuke',   size: '600% hit (Lv10) on one of the largest enemy squads' },
    bon_appeti: { name: 'Bon Appeti', basis: 'army', pct: 4,  effect: 'nuke',   size: '600% hit (Lv10) on one of the largest enemy squads' },
    frostwing:  { name: 'Frostwing',  basis: 'army', pct: 8,  effect: 'repeat', size: 'repeated hits every 4 s' },
    huey_hops:  { name: 'Huey Hops',  basis: 'army', pct: 8,  effect: 'repeat', size: 'repeated hits every 4 s' },
    queen_bee:  { name: 'Queen Bee',  basis: 'army', pct: 8,  effect: 'repeat', size: 'repeated hits every 4 s' },
    jade_wyrm:  { name: 'Jade Wyrm',  basis: 'army', pct: 4,  effect: 'reduce', size: 'reduces enemy damage (9% at Lv10)' },
    hell_drider:{ name: 'Hell Drider',basis: 'army', pct: 7,  effect: 'petrify',size: 'petrifies one of the largest enemy squads (11 s per Crystal Briefs)' },
    tempestite: { name: 'Tempestite', basis: 'army', pct: 10, effect: 'stun',   size: 'stuns one of the largest enemy squads (stun length not checked)' },
    goblin:     { name: 'Goblin',     basis: 'cav',  pct: 10, effect: 'stack',  size: '+Cav ATK, stacks (size not checked)' },
    trickstar:  { name: 'Trickstar',  basis: 'rng',  pct: 10, effect: 'stack',  size: '+Rng ATK, stacks (size not checked)' },
    hoarder:    { name: 'Hoarder',    basis: 'inf',  pct: 12, effect: 'shield', size: 'shield on part of your Inf (size not checked)' },
    saberfang:  { name: 'Saberfang',  basis: 'cav',  pct: 12, effect: 'shield', size: 'shield on part of your Cav (size not checked)' },
    snow_beast: { name: 'Snow Beast', basis: 'rng',  pct: 12, effect: 'shield', size: 'shield on part of your Rng (size not checked)' },
    gryphon:    { name: 'Gryphon',    basis: 'army', pct: 10, effect: 'buff',   size: '+Army ATK for a time (size not checked)' }
  };

  var DEFAULT_OPTIONS = {
    squadsPerType: 4,          // wiki
    laneSpacing: 1,            // GUESS
    rowSpacing: 1,             // GUESS
    frontGap: 2,               // GUESS: distance between the two front rows
    tieBreak: 'front_then_lane', // GUESS, deterministic: 'front_then_lane' | 'low_lane' | 'high_lane'
    wedgeBackRow: 'stacked',   // GUESS: 'stacked' (2nd squad of each wedge front type behind its front squad) | 'line' (4 abreast)
    fort: 'none',
    fortSide: 'defender',      // assumption: the holder gets the fort boost
    winnerRule: 'loss_pct',    // GUESS (uncalibrated): 'loss_pct' (lower troop loss % wins on time) | 'wipe_only' (defender holds on time)
    rounds: 14
  };

  // Starting slots. x = lane (0..3, left to right), row = depth from own front (0 = front).
  // Phalanx rows follow the model v1.1 layer order. Wedge fronts follow the wiki (2 middle + 2 sides).
  function layoutSlots(formation, wedgeBackRow) {
    var F = E.FORMATIONS[formation] ? formation : 'inf_phalanx';
    var layers = E.FORMATIONS[F].layers;
    var slots = [];
    var isWedge = layers[0].length === 2;
    if (!isWedge) {
      layers.forEach(function (layer, li) {
        for (var lane = 0; lane < 4; lane++) slots.push({ type: layer[0], lane: lane, row: li });
      });
      return slots;
    }
    var mid = layers[0][0], side = layers[0][1];
    // front row: side, middle, middle, side
    slots.push({ type: side, lane: 0, row: 0 }, { type: mid, lane: 1, row: 0 }, { type: mid, lane: 2, row: 0 }, { type: side, lane: 3, row: 0 });
    if (wedgeBackRow === 'line') {
      slots.push({ type: side, lane: 0, row: 1 }, { type: mid, lane: 1, row: 1 }, { type: mid, lane: 2, row: 1 }, { type: side, lane: 3, row: 1 });
    } else {
      // stacked: the other two middle-type squads sit behind the middle, the other two side-type squads behind the sides
      slots.push({ type: side, lane: 0, row: 1 }, { type: mid, lane: 1, row: 1 }, { type: mid, lane: 2, row: 1 }, { type: side, lane: 3, row: 1 });
    }
    for (var li2 = 1; li2 < layers.length; li2++) {
      for (var lane2 = 0; lane2 < 4; lane2++) slots.push({ type: layers[li2][0], lane: lane2, row: li2 + 1 });
    }
    return slots;
  }

  function heroBonusFor(side) {
    if (!side || !side.heroes || !H) return null;
    var lineup = side.heroes.lineup || [];
    if (!lineup.length) return null;
    var roster = side.heroes.roster || {};
    var heroes = lineup.map(function (entry) {
      var id = typeof entry === 'string' ? entry : (entry && entry.id);
      var fromRoster = Array.isArray(roster)
        ? roster.find(function (x) { return x && x.id === id; })
        : roster[id];
      var raw = Object.assign({ id: id, grade: 5 }, fromRoster || {}, typeof entry === 'object' ? entry : {});
      if (side.heroes.useArmaments === false) raw.armament = null;
      return H.normalizeHero(raw);
    }).filter(Boolean);
    if (!heroes.length) return null;
    return { total: H.lineupBonuses(heroes, { includeHeroSkills: side.heroes.useSkills !== false }) };
  }

  function heroTypeCounts(side) {
    var counts = { inf: 0, rng: 0, cav: 0, other: 0 };
    if (!side || !side.heroes || !H) return counts;
    (side.heroes.lineup || []).forEach(function (entry) {
      var id = typeof entry === 'string' ? entry : (entry && entry.id);
      var h = H.lookupCatalog({ id: id });
      var ty = h && (h.type || h.troop);
      if (ty && counts[ty] != null) counts[ty]++; else counts.other++;
    });
    return counts;
  }

  function statsWithHeroesAndFort(side, fortKey, getsFort) {
    var stats = clone(side.stats || {});
    var hb = heroBonusFor(side);
    if (hb) stats = H.applyBonusesToStats(stats, hb.total);
    var fort = FORTS[fortKey];
    if (getsFort && fort && fort.type) {
      stats.typed = stats.typed || {};
      stats.typed[fort.type] = stats.typed[fort.type] || { atk: 0, def: 0, hp: 0 };
      ['atk', 'def', 'hp'].forEach(function (k) { if (fort[k]) stats.typed[fort.type][k] = num(stats.typed[fort.type][k]) + fort[k]; });
    }
    return { stats: stats, heroBonus: hb ? hb.total : null };
  }

  // Split n troops into k squads as evenly as possible (first squads get the remainder).
  function splitEven(n, k) {
    var out = [], base = Math.floor(n / k), rem = n - base * k;
    for (var i = 0; i < k; i++) out.push(base + (i < rem ? 1 : 0));
    return out;
  }

  function buildSquads(sideKey, side, stats, params, opt) {
    var troops = E.normalizeTroops(side.troops);
    var bon = E.effectiveBonuses(stats);
    var prefix = sideKey === 'attacker' ? 'A' : 'D';
    var slots = layoutSlots(side.formation, opt.wedgeBackRow);
    var squads = [];
    var perTypeIndex = {};
    TYPES.forEach(function (ty) {
      var typeSlots = slots.filter(function (s) { return s.type === ty; });
      var k = Math.min(opt.squadsPerType, typeSlots.length || opt.squadsPerType);
      var total = E.typeTotal(troops, ty);
      if (total <= 0) return;
      // Each squad of a type gets the same tier mix (GUESS: the game's split by tier is unpublished).
      var parts = {};
      TIERS.forEach(function (ti) { parts[ti] = splitEven(troops[ty][ti], k); });
      for (var i = 0; i < k; i++) {
        var tiers = {}, count = 0;
        TIERS.forEach(function (ti) {
          var b = E.BASE_STATS[ty][ti];
          tiers[ti] = {
            count: parts[ti][i], alive: parts[ti][i],
            atk: b.atk * (1 + bon[ty].atk / 100),
            def: b.def * (1 + bon[ty].def / 100),
            hp: b.hp * (1 + (bon[ty].hp * params.hpWeight) / 100)
          };
          count += parts[ti][i];
        });
        if (count <= 0) continue;
        var slot = typeSlots[i] || { lane: i, row: 3 };
        perTypeIndex[ty] = (perTypeIndex[ty] || 0) + 1;
        squads.push({ id: prefix + '-' + SHORT[ty] + perTypeIndex[ty], side: sideKey, type: ty, lane: slot.lane, row: slot.row, tiers: tiers, count: count, target: null, buffer: false });
      }
    });
    // Optional buffers: small squads placed in front of the formation (row -1). GUESS on placement.
    var buffers = side.buffers || {};
    TYPES.forEach(function (ty) {
      var n = Math.max(0, Math.floor(num(buffers[ty] && typeof buffers[ty] === 'object' ? buffers[ty].count : buffers[ty])));
      if (!n) return;
      var tier = Math.max(1, Math.min(5, Math.round(num(buffers[ty] && buffers[ty].tier) || 4)));
      var k = Math.min(4, n);
      var parts = splitEven(n, k);
      var lanes = k === 4 ? [0, 1, 2, 3] : k === 3 ? [0.5, 1.5, 2.5] : k === 2 ? [1, 2] : [1.5];
      for (var i = 0; i < k; i++) {
        if (parts[i] <= 0) continue;
        var b = E.BASE_STATS[ty][tier];
        var tiers = {};
        TIERS.forEach(function (t) { tiers[t] = { count: 0, alive: 0, atk: 0, def: 0, hp: 0 }; });
        tiers[tier] = { count: parts[i], alive: parts[i], atk: b.atk * (1 + bon[ty].atk / 100), def: b.def * (1 + bon[ty].def / 100), hp: b.hp * (1 + (bon[ty].hp * params.hpWeight) / 100) };
        squads.push({ id: prefix + '-Buf' + SHORT[ty] + (i + 1), side: sideKey, type: ty, lane: lanes[i], row: -1, tiers: tiers, count: parts[i], target: null, buffer: true });
      }
    });
    squads.forEach(function (s) {
      s.x = s.lane * opt.laneSpacing;
      s.y = (sideKey === 'attacker' ? -1 : 1) * (opt.frontGap / 2 + s.row * opt.rowSpacing);
    });
    return { squads: squads, troops: troops, bonuses: bon, formation: E.FORMATIONS[side.formation] ? side.formation : 'inf_phalanx' };
  }

  function alive(s) { var n = 0; TIERS.forEach(function (ti) { n += s.tiers[ti].alive; }); return n; }
  function sideAlive(list) { return list.reduce(function (a, s) { return a + alive(s); }, 0); }
  function hpPool(s) { var n = 0; TIERS.forEach(function (ti) { n += s.tiers[ti].alive * s.tiers[ti].hp; }); return n; }
  function avgDef(s) { var c = 0, d = 0; TIERS.forEach(function (ti) { c += s.tiers[ti].alive; d += s.tiers[ti].alive * s.tiers[ti].def; }); return c ? d / c : 0; }
  function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }

  function pickClosest(from, enemies, opt) {
    var live = enemies.filter(function (e) { return alive(e) > 0; });
    if (!live.length) return { target: null, tied: [] };
    var best = Infinity;
    live.forEach(function (e) { best = Math.min(best, dist(from, e)); });
    var tied = live.filter(function (e) { return Math.abs(dist(from, e) - best) < 1e-9; });
    var sorted = tied.slice().sort(function (a, b) {
      if (opt.tieBreak === 'low_lane' && a.lane !== b.lane) return a.lane - b.lane;
      if (opt.tieBreak === 'high_lane' && a.lane !== b.lane) return b.lane - a.lane;
      if (a.row !== b.row) return a.row - b.row;          // nearer the enemy's own front row
      if (a.lane !== b.lane) return a.lane - b.lane;
      return a.id < b.id ? -1 : 1;
    });
    return { target: sorted[0], tied: tied.map(function (e) { return e.id; }), distance: best };
  }

  function damageFrom(att, tgt, params) {
    var D = avgDef(tgt);
    var dmg = 0;
    TIERS.forEach(function (ti) {
      var g = att.tiers[ti];
      if (g.alive <= 0) return;
      var A = g.atk;
      var mitigation = A / (A + params.defFactor * D);
      dmg += g.alive * A * mitigation * E.counterMultiplier(att.type, tgt.type, params) * params.damageScale;
    });
    return dmg;
  }

  function applyDamage(s, damage) {
    var pool = hpPool(s);
    if (pool <= 0 || damage <= 0) return 0;
    var frac = Math.min(1, damage / pool);
    var killed = 0;
    TIERS.forEach(function (ti) {
      var g = s.tiers[ti];
      if (g.alive <= 0) return;
      var k = frac >= 1 ? g.alive : g.alive * frac;
      g.alive = Math.max(0, g.alive - k);
      if (g.alive < 0.5) { k += g.alive; g.alive = 0; }
      killed += k;
    });
    return killed;
  }

  function lossesByType(list) {
    var out = { inf: 0, rng: 0, cav: 0, siege: 0, total: 0 };
    list.forEach(function (s) { var l = s.count - alive(s); out[s.type] += l; out.total += l; });
    TYPES.forEach(function (ty) { out[ty] = Math.round(out[ty]); });
    out.total = Math.round(out.total);
    return out;
  }

  function startByType(list) {
    var out = { inf: 0, rng: 0, cav: 0, siege: 0, total: 0 };
    list.forEach(function (s) { out[s.type] += s.count; out.total += s.count; });
    return out;
  }

  // Familiar procs: timeline events only.
  function checkFamiliars(sideKey, fams, own, enemy, start, t, wave, events, state) {
    (fams || []).forEach(function (key, idx) {
      var f = FAMILIARS[key];
      if (!f) { return; }
      var id = sideKey + ':' + key + ':' + idx;
      if (state[id]) return;
      var lost = lossesByType(own), st = start;
      var fallenPct = f.basis === 'army'
        ? (st.total ? lost.total / st.total * 100 : 0)
        : (st[f.basis] ? lost[f.basis] / st[f.basis] * 100 : 0);
      if (fallenPct + 1e-9 < f.pct) return;
      state[id] = true;
      var ev = { t: t, wave: wave, side: sideKey, familiar: f.name, key: key, basis: f.basis === 'army' ? 'all own troops' : 'own ' + SHORT[f.basis], thresholdPct: f.pct, fallenPct: Math.round(fallenPct * 10) / 10, effect: f.effect, size: f.size, applied: false };
      if (['nuke', 'repeat', 'petrify', 'stun'].indexOf(f.effect) >= 0) {
        var live = enemy.filter(function (e) { return alive(e) > 0; });
        var max = live.reduce(function (m, e) { return Math.max(m, alive(e)); }, 0);
        var largest = live.filter(function (e) { return Math.abs(alive(e) - max) < 0.5; }).map(function (e) { return e.id; });
        ev.largestEnemySquads = largest;
        ev.note = largest.length > 1 ? 'Hits one of the largest enemy squads; which one is not published, so none is picked.' : (largest.length ? 'Largest enemy squad: ' + largest[0] : 'No enemy squad left.');
      }
      ev.note = (ev.note ? ev.note + ' ' : '') + 'Logged only: this version does not change damage or retargets for familiar procs.';
      events.push(ev);
    });
  }

  /**
   * Run one experimental squad battle.
   * input = { attacker: side, defender: side, params, options }
   * side = { troops, formation, stats, heroes: { lineup, roster }, familiars: [keys], buffers: { inf: {count, tier} } }
   */
  function simulate(input) {
    input = input || {};
    var opt = {};
    Object.keys(DEFAULT_OPTIONS).forEach(function (k) { opt[k] = DEFAULT_OPTIONS[k]; });
    Object.keys(input.options || {}).forEach(function (k) { if (input.options[k] !== undefined) opt[k] = input.options[k]; });
    var params = E.mergeParams(input.params);
    params.rounds = Math.max(1, Math.min(100, Math.round(num(opt.rounds) || params.rounds)));
    var aIn = input.attacker || {}, dIn = input.defender || {};
    var aS = statsWithHeroesAndFort(aIn, opt.fort, opt.fortSide === 'attacker');
    var dS = statsWithHeroesAndFort(dIn, opt.fort, opt.fortSide !== 'attacker');
    var A = buildSquads('attacker', aIn, aS.stats, params, opt);
    var D = buildSquads('defender', dIn, dS.stats, params, opt);
    var aStart = sideAlive(A.squads), dStart = sideAlive(D.squads);
    var aStartType = startByType(A.squads), dStartType = startByType(D.squads);
    var retargetLog = [], timeline = [], familiarEvents = [], famState = {};
    var initialTargets = [];

    function lockInitial(own, enemy, t) {
      own.forEach(function (s) {
        var p = pickClosest(s, enemy, opt);
        s.target = p.target ? p.target.id : null;
        initialTargets.push({ squad: s.id, target: s.target, distance: p.distance == null ? null : Math.round(p.distance * 1000) / 1000, tied: p.tied.length > 1 ? p.tied : undefined });
      });
    }
    lockInitial(A.squads, D.squads, 0);
    lockInitial(D.squads, A.squads, 0);

    function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

    var endedBy = 'time', roundsFought = 0;
    if (aStart <= 0 || dStart <= 0) endedBy = aStart <= 0 ? 'noAttacker' : 'noDefender';
    for (var r = 1; r <= params.rounds && endedBy === 'time' && aStart > 0 && dStart > 0; r++) {
      roundsFought = r;
      var t = 1 + 3 * (r - 1);
      var dmg = {};
      var hits = [];
      function fire(own, enemy) {
        own.forEach(function (s) {
          if (alive(s) <= 0 || !s.target) return;
          var tg = byId(enemy, s.target);
          if (!tg || alive(tg) <= 0) return;
          var d = damageFrom(s, tg, params);
          dmg[tg.id] = (dmg[tg.id] || 0) + d;
          hits.push({ from: s.id, to: tg.id });
        });
      }
      fire(A.squads, D.squads);
      fire(D.squads, A.squads);
      var killed = {};
      A.squads.concat(D.squads).forEach(function (s) { if (dmg[s.id]) killed[s.id] = Math.round(applyDamage(s, dmg[s.id])); });
      var died = A.squads.concat(D.squads).filter(function (s) { return s.count > 0 && alive(s) <= 0 && !s._dead; });
      died.forEach(function (s) { s._dead = true; });

      // Retarget only squads whose own target died. Lock otherwise.
      function retarget(own, enemy, sideKey) {
        own.forEach(function (s) {
          if (alive(s) <= 0 || !s.target) return;
          var tg = byId(enemy, s.target);
          if (tg && alive(tg) > 0) return;
          var p = pickClosest(s, enemy, opt);
          var old = s.target;
          s.target = p.target ? p.target.id : null;
          retargetLog.push({
            t: t, wave: r, side: sideKey, squad: s.id, squadType: s.type, oldTarget: old,
            oldTargetType: tg ? tg.type : null, newTarget: s.target, newTargetType: p.target ? p.target.type : null,
            reason: 'target squad died', distance: p.distance == null ? null : Math.round(p.distance * 1000) / 1000,
            tiedCandidates: p.tied.length > 1 ? p.tied : undefined, tieBreak: p.tied.length > 1 ? opt.tieBreak : undefined
          });
        });
      }
      retarget(A.squads, D.squads, 'attacker');
      retarget(D.squads, A.squads, 'defender');

      checkFamiliars('attacker', aIn.familiars, A.squads, D.squads, aStartType, t, r, familiarEvents, famState);
      checkFamiliars('defender', dIn.familiars, D.squads, A.squads, dStartType, t, r, familiarEvents, famState);

      timeline.push({
        wave: r, t: t,
        died: died.map(function (s) { return s.id; }),
        attackerAlive: Math.round(sideAlive(A.squads)), defenderAlive: Math.round(sideAlive(D.squads)),
        squads: A.squads.concat(D.squads).map(function (s) { return { id: s.id, alive: Math.round(alive(s)), target: alive(s) > 0 ? s.target : null }; })
      });
      if (sideAlive(D.squads) <= 0) endedBy = 'defenderWiped';
      else if (sideAlive(A.squads) <= 0) endedBy = 'attackerWiped';
    }

    var aLosses = lossesByType(A.squads), dLosses = lossesByType(D.squads);
    var aLossPct = aStart ? aLosses.total / aStart * 100 : 0;
    var dLossPct = dStart ? dLosses.total / dStart * 100 : 0;
    var winnerRule = opt.winnerRule === 'wipe_only' ? 'wipe_only' : 'loss_pct';
    opt.winnerRule = winnerRule;
    var winner, winnerBasis;
    if (endedBy === 'defenderWiped' || endedBy === 'noDefender') {
      winner = 'attacker'; winnerBasis = endedBy;
    } else if (endedBy === 'attackerWiped' || endedBy === 'noAttacker') {
      winner = 'defender'; winnerBasis = endedBy;
    } else if (winnerRule === 'wipe_only') {
      winner = 'defender'; winnerBasis = 'defender_holds_on_time';
    } else {
      winner = aLossPct < dLossPct ? 'attacker' : 'defender';
      winnerBasis = 'lower_loss_pct_on_time';
    }

    function squadOut(s) { return { id: s.id, type: s.type, lane: s.lane, row: s.row, buffer: s.buffer, start: s.count, alive: Math.round(alive(s)), lost: Math.round(s.count - alive(s)) }; }

    return {
      version: VERSION, label: LABEL, experimental: true, calibrated: false,
      options: opt, params: params,
      winner: winner, winnerRule: winnerRule, winnerBasis: winnerBasis, endedBy: endedBy, roundsFought: roundsFought,
      attacker: { start: Math.round(aStart), losses: aLosses, lossPct: aLossPct, formation: A.formation, squads: A.squads.map(squadOut), heroBonus: aS.heroBonus, heroCounts: heroTypeCounts(aIn) },
      defender: { start: Math.round(dStart), losses: dLosses, lossPct: dLossPct, formation: D.formation, squads: D.squads.map(squadOut), heroBonus: dS.heroBonus, heroCounts: heroTypeCounts(dIn) },
      layout: { attacker: A.squads.map(squadOut), defender: D.squads.map(squadOut) },
      initialTargets: initialTargets,
      retargetLog: retargetLog,
      familiarEvents: familiarEvents,
      timeline: timeline,
      assumptions: [
        'Squad coordinates behind the front row, spacing and army gap are guesses.',
        'Tie-break is deterministic (' + opt.tieBreak + ') and a guess. Retargeting is treated as not random (creator consensus; LoneVIBE dissents).',
        'No movement: squads stay at their starting positions.',
        'Heroes change stats only. Hero count per type is recorded but does not move squads (hero-position effect off).',
        'Familiar procs are timeline events only.',
        'Wonder rules: no walls and no castle charge-out (neither exists in this model). Fort boost goes to the ' + opt.fortSide + '.',
        winnerRule === 'wipe_only' ? 'Winner on time goes to defender (castle walkback rule; Wonder fights can end with attackers winning while defenders survive).' : 'Winner on time uses lower troop loss % (uncalibrated Wonder proxy; exact Lords Mobile morale formula is not modeled).'
      ]
    };
  }

  // Run the same fight in model v1.1 and in the squad model, for side-by-side comparison.
  function compare(input) {
    var a = input.attacker || {}, d = input.defender || {};
    function withBuffers(side) {
      var troops = E.normalizeTroops(side.troops);
      var b = side.buffers || {};
      TYPES.forEach(function (ty) {
        if (!b[ty]) return;
        var n = Math.max(0, Math.floor(num(typeof b[ty] === 'object' ? b[ty].count : b[ty])));
        var tier = Math.max(1, Math.min(5, Math.round(num(typeof b[ty] === 'object' ? b[ty].tier : 4) || 4)));
        troops[ty][tier] += n;
      });
      return troops;
    }
    var aS = statsWithHeroesAndFort(a, (input.options || {}).fort || 'none', ((input.options || {}).fortSide || 'defender') === 'attacker');
    var dS = statsWithHeroesAndFort(d, (input.options || {}).fort || 'none', ((input.options || {}).fortSide || 'defender') !== 'attacker');
    var v11 = E.simulate({
      attacker: { troops: withBuffers(a), formation: a.formation, stats: aS.stats },
      defender: { troops: withBuffers(d), formation: d.formation, stats: dS.stats, infirmaryCapacity: d.infirmaryCapacity, currentWounded: d.currentWounded },
      params: input.params
    });
    var sq = simulate(input);
    return {
      v11: { winner: v11.winner, verdict: v11.verdict, attackerLossPct: v11.attacker.lossPct, defenderLossPct: v11.defender.lossPct, roundsFought: v11.roundsFought, log: v11.log },
      squad: sq,
      disagreeOnWinner: v11.winner !== sq.winner
    };
  }

  var api = {
    VERSION: VERSION, LABEL: LABEL, FORTS: FORTS, FAMILIARS: FAMILIARS, DEFAULT_OPTIONS: DEFAULT_OPTIONS,
    layoutSlots: layoutSlots, simulate: simulate, compare: compare, heroTypeCounts: heroTypeCounts
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OnlyLordsWonder = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
