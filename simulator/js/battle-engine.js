/*!
 * OnlyLords — Nerf'd Warbook
 * battle-engine.js  (Model v1.1 — transparent approximation, calibrate with real reports)
 *
 * IGG does not publish the Lords Mobile battle formula. Everything here is an honest,
 * documented approximation built on verified public data:
 *   - Troop base ATK/DEF/HP/Speed per tier: Lords Mobile Wiki "Troop" page (Troop Attributes table).
 *   - Counter triangle: Lords Mobile Wiki "Troop" + "Army Lineup" pages, and Epic Nerf's own correction
 *     (chat 05, 2025-06-21: "Infantry are super weak to cavalry").
 *       Infantry beats Ranged, Ranged beats Cavalry, Cavalry beats Infantry.
 *       Every soldier type also beats Siege.
 *   - Lineup (formation) row order: Lords Mobile Wiki "Army Lineup" page.
 *   - Army ATK stacks additively onto typed ATK (chat 12: 1370% + 409% = 1779%).
 *   - Battles last 40 s, 3 s attack cooldown, 1 s first attack -> 14 attack waves.
 *   - Attacker wounded/dead: two real rally reports from Epic Nerf's account
 *     (225,600 wounded / 150,400 dead = 60/40, and 808,792 / 548,169 ≈ 59.6/40.4).
 *     Default is 60% wounded / 40% dead. An estimate, not IGG's hidden formula.
 * Every other number is a tunable parameter in DEFAULT_PARAMS.
 *
 * Works as a browser classic <script> (window.OnlyLordsEngine) and as a CommonJS module (Node tests).
 */
(function (root) {
  'use strict';

  var VERSION = '1.1';
  var TYPES = ['inf', 'rng', 'cav', 'siege'];
  var SOLDIERS = ['inf', 'rng', 'cav'];
  var TIERS = [1, 2, 3, 4, 5];
  var TYPE_NAMES = { inf: 'Infantry', rng: 'Ranged', cav: 'Cavalry', siege: 'Siege' };

  // Base stats per tier — Lords Mobile Wiki, "Troop Attributes".
  var BASE_STATS = {
    inf:   { 1: { atk: 100, def: 16, hp: 5460,  speed: 7 },  2: { atk: 200, def: 32, hp: 10920, speed: 9 },  3: { atk: 300, def: 48, hp: 16380, speed: 13 }, 4: { atk: 450, def: 72, hp: 24570, speed: 20 }, 5: { atk: 600, def: 96, hp: 32760, speed: 27 } },
    rng:   { 1: { atk: 120, def: 10, hp: 4910,  speed: 6 },  2: { atk: 240, def: 20, hp: 9820,  speed: 8 },  3: { atk: 360, def: 30, hp: 14730, speed: 11 }, 4: { atk: 540, def: 45, hp: 22095, speed: 15 }, 5: { atk: 720, def: 60, hp: 29460, speed: 19 } },
    cav:   { 1: { atk: 102, def: 12, hp: 5110,  speed: 5 },  2: { atk: 204, def: 24, hp: 10220, speed: 7 },  3: { atk: 306, def: 36, hp: 15330, speed: 9 },  4: { atk: 459, def: 54, hp: 22995, speed: 13 }, 5: { atk: 612, def: 72, hp: 30660, speed: 17 } },
    siege: { 1: { atk: 138, def: 10, hp: 4370,  speed: 9 },  2: { atk: 276, def: 20, hp: 8740,  speed: 13 }, 3: { atk: 414, def: 30, hp: 13110, speed: 18 }, 4: { atk: 621, def: 45, hp: 19665, speed: 31 }, 5: { atk: 828, def: 60, hp: 26220, speed: 42 } }
  };

  // attacker type -> list of types it has the advantage against.
  var COUNTERS = { inf: ['rng', 'siege'], rng: ['cav', 'siege'], cav: ['inf', 'siege'], siege: [] };

  // Lineups: layers from FRONT to BACK (wiki Army Lineup grids, right column = front).
  // Wedges put two types on the frontline together.
  var FORMATIONS = {
    inf_phalanx: { name: 'Infantry Phalanx', layers: [['inf'], ['cav'], ['rng'], ['siege']] },
    rng_phalanx: { name: 'Ranged Phalanx',   layers: [['rng'], ['inf'], ['cav'], ['siege']] },
    cav_phalanx: { name: 'Cavalry Phalanx',  layers: [['cav'], ['rng'], ['inf'], ['siege']] },
    inf_wedge:   { name: 'Infantry Wedge',   layers: [['inf', 'rng'], ['cav'], ['siege']] },
    rng_wedge:   { name: 'Ranged Wedge',     layers: [['rng', 'cav'], ['inf'], ['siege']] },
    cav_wedge:   { name: 'Cavalry Wedge',    layers: [['cav', 'inf'], ['rng'], ['siege']] }
  };
  var FORMATION_KEYS = Object.keys(FORMATIONS);

  var DEFAULT_PARAMS = {
    rounds: 14,               // 40 s battle, 1 s first hit then every 3 s
    counterBonus: 1.5,        // damage x when attacker type counters target type
    counteredPenalty: 0.75,   // damage x when the target type counters the attacker type
    defFactor: 4,             // mitigation = A / (A + defFactor * D)
    hpWeight: 1.0,            // HP bonus % counted at this fraction (chat 12 rule of thumb was 0.5–0.9)
    damageScale: 1.0,         // global calibration knob for kill speed
    moraleBreakPct: 100,      // attacker retreats once it has lost this % of troops (100 = fights to the end)
    walkbackWarnPct: 60,      // flag walkback risk if attacker losses exceed this %
    attackerWoundedPct: 60,   // % of attacker losses that come home wounded; the rest are dead. 60/40 estimate from Epic Nerf's rally reports.
    woundedPriority: 'proportional' // how infirmary beds are shared across tiers: 'proportional' | 'highTierFirst'
  };

  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function emptyTroops() {
    var t = {};
    TYPES.forEach(function (ty) { t[ty] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; });
    return t;
  }

  function normalizeTroops(troops) {
    var out = emptyTroops();
    if (!troops) return out;
    TYPES.forEach(function (ty) {
      TIERS.forEach(function (ti) {
        var v = troops[ty] && troops[ty][ti];
        out[ty][ti] = Math.max(0, Math.floor(num(v)));
      });
    });
    return out;
  }

  function totalTroops(troops) {
    var s = 0;
    TYPES.forEach(function (ty) { TIERS.forEach(function (ti) { s += num(troops[ty] && troops[ty][ti]); }); });
    return s;
  }

  function typeTotal(troops, ty) {
    var s = 0; TIERS.forEach(function (ti) { s += num(troops[ty] && troops[ty][ti]); }); return s;
  }

  /**
   * Effective bonus % per type, stacking ADDITIVELY:
   *   typed% + army% + (skins% if on) + (artifacts% if on) + (familiars% if on)
   * stats: { typed: { inf:{atk,def,hp}, rng:{...}, cav:{...}, siege:{...} },
   *          army: {atk,def,hp},
   *          bonuses: { skins:{on,atk,def,hp}, artifacts:{...}, familiars:{...} } }
   */
  function effectiveBonuses(stats) {
    stats = stats || {};
    var typed = stats.typed || {};
    var army = stats.army || {};
    var bonuses = stats.bonuses || {};
    var extra = { atk: 0, def: 0, hp: 0 };
    ['skins', 'artifacts', 'familiars'].forEach(function (k) {
      var b = bonuses[k];
      if (b && b.on) { extra.atk += num(b.atk); extra.def += num(b.def); extra.hp += num(b.hp); }
    });
    var out = {};
    TYPES.forEach(function (ty) {
      var t = typed[ty] || {};
      out[ty] = {
        atk: num(t.atk) + num(army.atk) + extra.atk,
        def: num(t.def) + num(army.def) + extra.def,
        hp:  num(t.hp)  + num(army.hp)  + extra.hp
      };
    });
    return out;
  }

  function counterMultiplier(attType, tgtType, params) {
    if (COUNTERS[attType].indexOf(tgtType) >= 0) return params.counterBonus;
    if (COUNTERS[tgtType].indexOf(attType) >= 0) return params.counteredPenalty;
    return 1;
  }

  function buildSide(side, params) {
    var troops = normalizeTroops(side.troops);
    var bon = effectiveBonuses(side.stats);
    var groups = {};
    TYPES.forEach(function (ty) {
      var tiers = {};
      TIERS.forEach(function (ti) {
        var b = BASE_STATS[ty][ti];
        tiers[ti] = {
          count: troops[ty][ti],
          alive: troops[ty][ti],
          atk: b.atk * (1 + bon[ty].atk / 100),
          def: b.def * (1 + bon[ty].def / 100),
          hp:  b.hp  * (1 + (bon[ty].hp * params.hpWeight) / 100)
        };
      });
      groups[ty] = tiers;
    });
    return { troops: troops, bonuses: bon, groups: groups, formation: FORMATIONS[side.formation] ? side.formation : 'inf_phalanx' };
  }

  function aliveOfType(sideState, ty) {
    var s = 0; TIERS.forEach(function (ti) { s += sideState.groups[ty][ti].alive; }); return s;
  }

  function aliveTotal(sideState) {
    var s = 0; TYPES.forEach(function (ty) { s += aliveOfType(sideState, ty); }); return s;
  }

  // Current targetable front layer: first layer (front to back) with any troops alive.
  function frontLayer(sideState) {
    var layers = FORMATIONS[sideState.formation].layers;
    for (var i = 0; i < layers.length; i++) {
      var alive = layers[i].filter(function (ty) { return aliveOfType(sideState, ty) > 0; });
      if (alive.length) return alive;
    }
    return [];
  }

  // Effective HP pool of a type (used to split damage across a wedge's two front types).
  function hpPool(sideState, ty) {
    var s = 0; TIERS.forEach(function (ti) { var g = sideState.groups[ty][ti]; s += g.alive * g.hp; }); return s;
  }

  // Damage one side deals this wave, returned as { [targetType]: damage }.
  function waveDamage(att, def, params) {
    var targets = frontLayer(def);
    var out = {};
    if (!targets.length) return out;
    var pools = targets.map(function (ty) { return hpPool(def, ty); });
    var poolSum = pools.reduce(function (a, b) { return a + b; }, 0) || 1;
    TYPES.forEach(function (aty) {
      TIERS.forEach(function (ati) {
        var g = att.groups[aty][ati];
        if (g.alive <= 0) return;
        targets.forEach(function (tty, idx) {
          var share = pools[idx] / poolSum;
          // average target DEF of that type, weighted by alive count
          var cnt = 0, defSum = 0;
          TIERS.forEach(function (tti) { var tg = def.groups[tty][tti]; cnt += tg.alive; defSum += tg.alive * tg.def; });
          var D = cnt ? defSum / cnt : 0;
          var A = g.atk;
          var mitigation = A / (A + params.defFactor * D);
          var dmg = g.alive * A * mitigation * counterMultiplier(aty, tty, params) * params.damageScale * share;
          out[tty] = (out[tty] || 0) + dmg;
        });
      });
    });
    return out;
  }

  // Apply damage to a type: kills spread across tiers proportional to each tier's HP pool.
  function applyDamage(def, ty, damage) {
    var pool = hpPool(def, ty);
    if (pool <= 0 || damage <= 0) return 0;
    var frac = Math.min(1, damage / pool);
    var killed = 0;
    TIERS.forEach(function (ti) {
      var g = def.groups[ty][ti];
      if (g.alive <= 0) return;
      var k = frac >= 1 ? g.alive : g.alive * frac;
      g.alive = Math.max(0, g.alive - k);
      if (g.alive < 0.5) { k += g.alive; g.alive = 0; }
      killed += k;
    });
    return killed;
  }

  function lossesOf(sideState) {
    var out = {}; var total = 0;
    TYPES.forEach(function (ty) {
      out[ty] = {};
      TIERS.forEach(function (ti) {
        var g = sideState.groups[ty][ti];
        var l = Math.round(g.count - g.alive);
        out[ty][ti] = l; total += l;
      });
    });
    out.total = total;
    return out;
  }

  /**
   * Split defender losses into wounded (infirmary) vs dead (reds) using open beds.
   */
  function splitWounded(losses, infirmaryCapacity, currentWounded, priority) {
    var cap = Math.max(0, Math.floor(num(infirmaryCapacity)));
    var cur = Math.max(0, Math.floor(num(currentWounded)));
    var openBeds = Math.max(0, cap - cur);
    var total = losses.total || 0;
    var woundedTotal = Math.min(openBeds, total);
    var wounded = emptyTroops(), dead = emptyTroops();
    if (priority === 'highTierFirst') {
      var left = woundedTotal;
      [5, 4, 3, 2, 1].forEach(function (ti) {
        TYPES.forEach(function (ty) {
          var l = losses[ty][ti];
          var w = Math.min(l, left); left -= w;
          wounded[ty][ti] = w; dead[ty][ti] = l - w;
        });
      });
    } else {
      var ratio = total ? woundedTotal / total : 0;
      var assigned = 0, cells = [];
      TYPES.forEach(function (ty) { TIERS.forEach(function (ti) {
        var l = losses[ty][ti]; var w = Math.floor(l * ratio);
        wounded[ty][ti] = w; assigned += w; cells.push([ty, ti, l * ratio - w]);
      }); });
      // distribute rounding remainder deterministically (largest remainder first)
      cells.sort(function (a, b) { return b[2] - a[2]; });
      var rem = woundedTotal - assigned;
      for (var i = 0; i < cells.length && rem > 0; i++) {
        var c = cells[i];
        if (wounded[c[0]][c[1]] < losses[c[0]][c[1]]) { wounded[c[0]][c[1]]++; rem--; }
      }
      TYPES.forEach(function (ty) { TIERS.forEach(function (ti) { dead[ty][ti] = losses[ty][ti] - wounded[ty][ti]; }); });
    }
    var deadTotal = total - woundedTotal;
    return {
      openBeds: openBeds,
      woundedTotal: woundedTotal,
      deadTotal: deadTotal,
      overflow: deadTotal > 0,
      bedsLeftAfter: openBeds - woundedTotal,
      wounded: wounded,
      dead: dead
    };
  }

  /**
   * Split a loss table into wounded vs dead by a wounded percentage.
   * Largest-remainder rounding keeps wounded + dead equal to losses on every cell and in total.
   * Rally attackers do not take 100% dead. 60% wounded / 40% dead is an estimate calibrated to
   * two real reports (225,600/150,400 and 808,792/548,169). Not IGG's hidden server formula.
   * Wonder and Castle rallies are not separately calibrated — pass a different woundedPct.
   */
  function splitCasualtiesByPct(losses, woundedPct) {
    var pct = clamp(num(woundedPct), 0, 100);
    var wounded = emptyTroops(), dead = emptyTroops();
    var total = 0;
    var cells = [];
    TYPES.forEach(function (ty) {
      TIERS.forEach(function (ti) {
        var l = Math.max(0, Math.round(num(losses && losses[ty] && losses[ty][ti])));
        total += l;
        cells.push({ ty: ty, ti: ti, l: l });
      });
    });
    var woundedTotal = Math.round(total * pct / 100);
    var ratio = total ? woundedTotal / total : 0;
    var assigned = 0;
    cells.forEach(function (c) {
      c.exact = c.l * ratio;
      c.w = Math.floor(c.exact);
      assigned += c.w;
    });
    var rem = woundedTotal - assigned;
    cells.slice().sort(function (a, b) { return (b.exact - b.w) - (a.exact - a.w); }).forEach(function (c) {
      if (rem > 0 && c.w < c.l) { c.w++; rem--; }
    });
    cells.forEach(function (c) {
      wounded[c.ty][c.ti] = c.w;
      dead[c.ty][c.ti] = c.l - c.w;
    });
    return {
      woundedPct: pct,
      deadPct: Math.round((100 - pct) * 1000) / 1000,
      woundedTotal: woundedTotal,
      deadTotal: total - woundedTotal,
      wounded: wounded,
      dead: dead
    };
  }

  // Which counter relationship does the attacker's main damage type have vs the defender's front?
  function counterAdvantage(attSide, defSide) {
    var dmgType = null, best = -1;
    SOLDIERS.concat(['siege']).forEach(function (ty) {
      var p = 0; TIERS.forEach(function (ti) { var g = attSide.groups[ty][ti]; p += g.count * g.atk; });
      if (p > best) { best = p; dmgType = ty; }
    });
    var front = FORMATIONS[defSide.formation].layers[0].filter(function (ty) { return typeTotal(defSide.troops, ty) > 0; });
    if (!front.length) front = frontLayer(defSide);
    var hasAdv = front.some(function (f) { return COUNTERS[dmgType].indexOf(f) >= 0; });
    var hasDis = front.some(function (f) { return COUNTERS[f].indexOf(dmgType) >= 0; });
    var label = hasAdv && !hasDis ? 'Counter Advantage' : hasDis && !hasAdv ? 'Countered' : hasAdv && hasDis ? 'Mixed Front' : 'Neutral';
    return { mainType: dmgType, defenderFront: front, label: label };
  }

  function mergeParams(p) {
    var out = {};
    Object.keys(DEFAULT_PARAMS).forEach(function (k) { out[k] = DEFAULT_PARAMS[k]; });
    if (p) Object.keys(p).forEach(function (k) { if (k in DEFAULT_PARAMS && p[k] !== undefined && p[k] !== '') out[k] = (k === 'woundedPriority') ? p[k] : num(p[k]); });
    out.rounds = clamp(Math.round(out.rounds), 1, 100);
    out.moraleBreakPct = clamp(out.moraleBreakPct, 1, 100);
    out.attackerWoundedPct = clamp(out.attackerWoundedPct, 0, 100);
    return out;
  }

  /**
   * Run one battle. Deterministic: same input -> same output.
   * input = { attacker: {troops, formation, stats}, defender: {troops, formation, stats, infirmaryCapacity, currentWounded}, params }
   */
  function simulate(input) {
    var params = mergeParams(input && input.params);
    var A = buildSide(input.attacker || {}, params);
    var D = buildSide(input.defender || {}, params);
    var attStart = aliveTotal(A), defStart = aliveTotal(D);
    var log = [];
    var endedBy = 'time';
    var roundsFought = 0;

    if (attStart <= 0 || defStart <= 0) {
      endedBy = attStart <= 0 ? 'noAttacker' : 'noDefender';
    } else {
      for (var r = 1; r <= params.rounds; r++) {
        roundsFought = r;
        var targetsD = frontLayer(D).slice();
        var targetsA = frontLayer(A).slice();
        var dmgToD = waveDamage(A, D, params);
        var dmgToA = waveDamage(D, A, params);  // simultaneous: computed before applying
        var killedD = 0, killedA = 0;
        Object.keys(dmgToD).forEach(function (ty) { killedD += applyDamage(D, ty, dmgToD[ty]); });
        Object.keys(dmgToA).forEach(function (ty) { killedA += applyDamage(A, ty, dmgToA[ty]); });
        log.push({ round: r, attackerHits: targetsD, defenderHits: targetsA, defenderKilled: Math.round(killedD), attackerKilled: Math.round(killedA), attackerAlive: Math.round(aliveTotal(A)), defenderAlive: Math.round(aliveTotal(D)) });
        if (aliveTotal(D) <= 0) { endedBy = 'defenderWiped'; break; }
        if (aliveTotal(A) <= 0) { endedBy = 'attackerWiped'; break; }
        if ((attStart - aliveTotal(A)) / attStart * 100 >= params.moraleBreakPct) { endedBy = 'attackerRetreat'; break; }
      }
    }

    var attLoss = lossesOf(A), defLoss = lossesOf(D);
    var split = splitWounded(defLoss, input.defender && input.defender.infirmaryCapacity, input.defender && input.defender.currentWounded, params.woundedPriority);
    var attSplit = splitCasualtiesByPct(attLoss, params.attackerWoundedPct);
    var attLossPct = attStart ? attLoss.total / attStart * 100 : 0;
    var defLossPct = defStart ? defLoss.total / defStart * 100 : 0;

    var winner, verdict, verdictDetail;
    if (endedBy === 'noDefender') { winner = 'attacker'; verdict = 'Empty Target'; verdictDetail = 'Defender has no troops entered.'; }
    else if (endedBy === 'noAttacker') { winner = 'defender'; verdict = 'No Attack'; verdictDetail = 'Attacker has no troops entered.'; }
    else if (endedBy === 'defenderWiped') {
      winner = 'attacker';
      if (split.overflow) { verdict = 'BURN'; verdictDetail = 'Defender wiped and the infirmary overflowed: ' + split.deadTotal.toLocaleString('en-US') + ' troops die as reds.'; }
      else { verdict = 'WIN (No Burn)'; verdictDetail = 'Defender wiped but every loss fits in the infirmary (all wounded, no reds).'; }
    } else if (endedBy === 'attackerWiped') { winner = 'defender'; verdict = 'ATTACKER WIPED'; verdictDetail = 'The rally is destroyed before it breaks the defender.'; }
    else { winner = 'defender'; verdict = 'WALKBACK'; verdictDetail = endedBy === 'attackerRetreat' ? 'Attacker hit the morale/retreat threshold and walks back.' : 'Time runs out (' + params.rounds + ' waves) with defenders still standing — the rally walks back.'; }

    return {
      version: VERSION,
      params: params,
      winner: winner,
      verdict: verdict,
      verdictDetail: verdictDetail,
      endedBy: endedBy,
      roundsFought: roundsFought,
      walkbackRisk: attLossPct >= params.walkbackWarnPct && winner === 'attacker',
      attacker: { start: attStart, losses: attLoss, lossPct: attLossPct, wounded: attSplit.woundedTotal, dead: attSplit.deadTotal, casualtySplit: attSplit, bonuses: A.bonuses, formation: A.formation },
      defender: { start: defStart, losses: defLoss, lossPct: defLossPct, infirmary: split, bonuses: D.bonuses, formation: D.formation },
      counter: counterAdvantage(A, D),
      log: log
    };
  }

  // Run the same battle against every defender (or attacker) formation.
  function sweepFormations(input, which) {
    which = which === 'attacker' ? 'attacker' : 'defender';
    return FORMATION_KEYS.map(function (fk) {
      var copy = JSON.parse(JSON.stringify(input));
      copy[which] = copy[which] || {};
      copy[which].formation = fk;
      var r = simulate(copy);
      return { formation: fk, name: FORMATIONS[fk].name, verdict: r.verdict, winner: r.winner, attackerLossPct: r.attacker.lossPct, defenderLossPct: r.defender.lossPct, defenderDead: r.defender.infirmary.deadTotal };
    });
  }

  // ---------- Walk time helpers (shared verified speeds) ----------
  // A march moves at the speed of its SLOWEST troop (highest speed number).
  function slowestSpeed(troops) {
    var t = normalizeTroops(troops); var worst = 0, who = null;
    TYPES.forEach(function (ty) { TIERS.forEach(function (ti) {
      if (t[ty][ti] > 0 && BASE_STATS[ty][ti].speed > worst) { worst = BASE_STATS[ty][ti].speed; who = { type: ty, tier: ti }; }
    }); });
    return { speed: worst, troop: who };
  }

  /**
   * Classify a march from seconds-per-tile.
   * refSecPerTile + refSpeed (optional): a known march (e.g. your own T5 cav) to calibrate.
   * Without a reference, compares against the fastest march you entered.
   */
  function classifyMarches(marches, opts) {
    opts = opts || {};
    var rows = (marches || []).map(function (m, i) {
      var tiles = num(m.tiles), secs = num(m.seconds);
      return { idx: i, label: m.label || ('March ' + (i + 1)), tiles: tiles, seconds: secs, spt: tiles > 0 ? secs / tiles : 0 };
    }).filter(function (r) { return r.spt > 0; });
    if (!rows.length) return { rows: [], reference: null };
    var refSpt, refSpeed;
    if (num(opts.refSecPerTile) > 0 && num(opts.refSpeed) > 0) { refSpt = num(opts.refSecPerTile); refSpeed = num(opts.refSpeed); }
    else { var fastest = rows.reduce(function (a, b) { return a.spt <= b.spt ? a : b; }); refSpt = fastest.spt; refSpeed = null; }
    var candidates = [];
    TYPES.forEach(function (ty) { [4, 5].forEach(function (ti) { candidates.push({ type: ty, tier: ti, speed: BASE_STATS[ty][ti].speed }); }); });
    rows.forEach(function (r) {
      r.ratio = r.spt / refSpt;
      if (refSpeed) {
        var implied = refSpeed * r.ratio; r.impliedSpeed = implied;
        var best = candidates.slice().sort(function (a, b) { return Math.abs(a.speed - implied) - Math.abs(b.speed - implied); });
        r.likely = best.slice(0, 2).map(function (c) { return 'T' + c.tier + ' ' + TYPE_NAMES[c.type]; });
      }
      // ratio vs T5 cav speed = 17 -> T5 Inf would be 27/17 = 1.59x slower
      r.fasterThanInf = r.ratio < (27 / 17) * 0.93;
    });
    return { rows: rows, reference: { secPerTile: refSpt, speed: refSpeed } };
  }

  var api = {
    VERSION: VERSION, TYPES: TYPES, SOLDIERS: SOLDIERS, TIERS: TIERS, TYPE_NAMES: TYPE_NAMES,
    BASE_STATS: BASE_STATS, COUNTERS: COUNTERS, FORMATIONS: FORMATIONS, FORMATION_KEYS: FORMATION_KEYS,
    DEFAULT_PARAMS: DEFAULT_PARAMS,
    emptyTroops: emptyTroops, normalizeTroops: normalizeTroops, totalTroops: totalTroops, typeTotal: typeTotal,
    effectiveBonuses: effectiveBonuses, counterMultiplier: function (a, t, p) { return counterMultiplier(a, t, mergeParams(p)); },
    splitWounded: splitWounded, splitCasualtiesByPct: splitCasualtiesByPct, simulate: simulate, sweepFormations: sweepFormations,
    slowestSpeed: slowestSpeed, classifyMarches: classifyMarches, mergeParams: mergeParams
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OnlyLordsEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
