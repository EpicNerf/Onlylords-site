/*!
 * OnlyLords — lords-sim-client.js
 * Client adapter for the live BattleSimDll.dll combat engine hosted on Fly.io
 * (Manuel Varela's LordsSim / IGG BattleSimDll).
 *
 * Works as a browser classic <script> (window.OnlyLordsSimClient) and as a CommonJS module.
 */
(function (root) {
  'use strict';

  var DEFAULT_ENDPOINT = 'https://onlylords-sim-engine.fly.dev';
  var TYPES = ['inf', 'rng', 'cav', 'siege'];
  var TIERS = [5, 4, 3, 2, 1];
  var COUNTERS = { inf: ['rng', 'siege'], rng: ['cav', 'siege'], cav: ['inf', 'siege'], siege: [] };
  var FORM_LAYERS = {
    inf_phalanx: [['inf'], ['rng'], ['cav'], ['siege']],
    rng_phalanx: [['rng'], ['cav'], ['inf'], ['siege']],
    cav_phalanx: [['cav'], ['inf'], ['rng'], ['siege']],
    inf_wedge: [['inf', 'cav'], ['rng'], ['siege']],
    rng_wedge: [['rng', 'inf'], ['cav'], ['siege']],
    cav_wedge: [['cav', 'rng'], ['inf'], ['siege']]
  };

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function emptyGrid() {
    var g = {};
    TYPES.forEach(function (ty) { g[ty] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; });
    g.total = 0;
    return g;
  }

  function gridFromApi(byTier) {
    var g = emptyGrid();
    var tot = 0;
    TYPES.forEach(function (ty) {
      var row = (byTier && byTier[ty]) || {};
      TIERS.forEach(function (ti) {
        var v = Math.max(0, Math.round(num(row[String(ti)] != null ? row[String(ti)] : row[ti])));
        g[ty][ti] = v;
        tot += v;
      });
    });
    g.total = tot;
    return g;
  }

  function splitCasualtiesByPct(losses, woundedPct) {
    var pct = clamp(num(woundedPct), 0, 100);
    var wounded = emptyGrid(), dead = emptyGrid();
    var wTot = 0, dTot = 0;
    TYPES.forEach(function (ty) {
      TIERS.forEach(function (ti) {
        var l = Math.max(0, Math.round(num(losses[ty][ti])));
        var w = Math.round(l * pct / 100);
        wounded[ty][ti] = w;
        dead[ty][ti] = l - w;
        wTot += w;
        dTot += (l - w);
      });
    });
    wounded.total = wTot;
    dead.total = dTot;
    return { woundedPct: pct, deadPct: 100 - pct, woundedTotal: wTot, deadTotal: dTot, wounded: wounded, dead: dead };
  }

  function splitInfirmary(losses, capacity, currentWounded, priority) {
    var cap = Math.max(0, Math.floor(num(capacity)));
    var cur = Math.max(0, Math.floor(num(currentWounded)));
    var openBeds = Math.max(0, cap - cur);
    var total = losses.total || 0;
    var wounded = emptyGrid(), dead = emptyGrid();
    var wTot = 0;
    if (total <= 0) {
      return { openBeds: openBeds, bedsLeftAfter: openBeds, overflow: false, woundedTotal: 0, deadTotal: 0, wounded: wounded, dead: dead };
    }
    if (total <= openBeds) {
      TYPES.forEach(function (ty) { TIERS.forEach(function (ti) { wounded[ty][ti] = losses[ty][ti]; }); });
      wounded.total = total;
      return { openBeds: openBeds, bedsLeftAfter: openBeds - total, overflow: false, woundedTotal: total, deadTotal: 0, wounded: wounded, dead: dead };
    }
    if (priority === 'highTierFirst') {
      var left = openBeds;
      TIERS.forEach(function (ti) {
        var tierSum = 0;
        TYPES.forEach(function (ty) { tierSum += losses[ty][ti]; });
        if (tierSum <= 0) return;
        var ratio = left >= tierSum ? 1 : left / tierSum;
        TYPES.forEach(function (ty) {
          var l = losses[ty][ti];
          var w = Math.min(l, Math.floor(l * ratio));
          wounded[ty][ti] = w;
          dead[ty][ti] = l - w;
          wTot += w;
          left -= w;
        });
      });
    } else {
      var share = openBeds / total;
      TYPES.forEach(function (ty) {
        TIERS.forEach(function (ti) {
          var l = losses[ty][ti];
          var w = Math.min(l, Math.floor(l * share));
          wounded[ty][ti] = w;
          dead[ty][ti] = l - w;
          wTot += w;
        });
      });
    }
    wounded.total = wTot;
    dead.total = total - wTot;
    return { openBeds: openBeds, bedsLeftAfter: Math.max(0, openBeds - wTot), overflow: dead.total > 0, woundedTotal: wTot, deadTotal: dead.total, wounded: wounded, dead: dead };
  }

  function describeCounter(attTroops, defTroops, defFormation) {
    var mainType = 'inf', best = -1;
    TYPES.forEach(function (ty) {
      var s = 0;
      TIERS.forEach(function (ti) { s += num((attTroops && attTroops[ty] && attTroops[ty][ti]) || 0); });
      if (s > best) { best = s; mainType = ty; }
    });
    var layers = FORM_LAYERS[defFormation] || FORM_LAYERS.inf_phalanx;
    var front = layers[0].filter(function (ty) {
      var s = 0;
      TIERS.forEach(function (ti) { s += num((defTroops && defTroops[ty] && defTroops[ty][ti]) || 0); });
      return s > 0;
    });
    if (!front.length) front = layers[0].slice();
    var hasAdv = front.some(function (f) { return COUNTERS[mainType].indexOf(f) >= 0; });
    var hasDis = front.some(function (f) { return COUNTERS[f].indexOf(mainType) >= 0; });
    var label = hasAdv && !hasDis ? 'Counter Advantage' : hasDis && !hasAdv ? 'Countered' : hasAdv && hasDis ? 'Mixed Front' : 'Neutral';
    return { mainType: mainType, defenderFront: front, label: label };
  }

  function mapSidePayload(side, extra) {
    extra = extra || {};
    var heroes = (extra.heroes || []).map(function (h) {
      if (!h) return null;
      if (typeof h === 'number') return { id: h, r: 8, s: 5 };
      if (typeof h === 'string') return { slug: h, r: 8, s: 5 };
      var gradeRaw = (h.s != null && h.s !== '') ? h.s : h.grade;
      var gradeNum = (gradeRaw == null || gradeRaw === '') ? 5 : Math.round(num(gradeRaw));
      // Live BattleSimDll scores grade 0 like Common/White, not Gold. Do not coerce 0 to 5.
      var gradeSent = (!isFinite(gradeNum) || gradeNum <= 0) ? 1 : clamp(gradeNum, 1, 5);
      var out = { r: clamp(Math.round(num(h.r || h.rank || 8)), 1, 8), s: gradeSent };
      if (typeof h.id === 'number') out.id = h.id;
      else if (h.id) out.slug = String(h.id);
      if (h.slug) out.slug = String(h.slug);
      if (h.name) out.name = String(h.name);
      return out;
    }).filter(Boolean).slice(0, 5);

    var familiars = (extra.familiars || []).map(function (f) {
      if (!f) return null;
      if (typeof f === 'number') return { id: f, n: 10 };
      if (typeof f === 'string') return { name: f, n: 10 };
      var out = { n: clamp(Math.round(num(f.n || f.level || 10)), 1, 10) };
      if (typeof f.id === 'number') out.id = f.id;
      else if (f.name) out.name = String(f.name);
      else if (f.id) out.name = String(f.id);
      return out;
    }).filter(Boolean).slice(0, 5);

    return {
      troops: side.troops,
      formation: side.formation,
      stats: side.stats,
      heroes: heroes,
      includeHeroSkills: extra.includeHeroSkills !== undefined ? !!extra.includeHeroSkills : true,
      familiars: familiars,
      leader: extra.leader !== undefined ? !!extra.leader : true,
      fury: !!extra.fury,
      rally: !!extra.rally,
      debuffs: extra.debuffs || { atk: 0, def: 0, hp: 0 },
      counters: extra.counters || { inf: 0, rng: 0, cav: 0 },
      mana: extra.mana || { inf: 0, rng: 0, cav: 0 },
      famStats: extra.famStats || [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]
    };
  }

  function buildPayload(input, opts) {
    opts = opts || {};
    var mode = opts.mode || 'campo';
    if (mode !== 'campo' && mode !== 'castillo' && mode !== 'wonder') mode = 'campo';
    var seed = clamp(Math.round(num(opts.seed != null ? opts.seed : 1)) || 1, 1, 1000);
    var payload = {
      mode: mode,
      seed: seed,
      wonderType: opts.wonderType || '',
      attacker: mapSidePayload(input.attacker || {}, opts.attacker),
      defender: mapSidePayload(input.defender || {}, opts.defender)
    };
    if (mode === 'castillo' && opts.wall) {
      payload.wall = {
        hp: opts.wall.hp !== '' && opts.wall.hp != null ? num(opts.wall.hp) : '',
        def: opts.wall.def !== '' && opts.wall.def != null ? num(opts.wall.def) : '',
        tower: opts.wall.tower !== '' && opts.wall.tower != null ? num(opts.wall.tower) : '',
        traps: Array.isArray(opts.wall.traps) ? opts.wall.traps.slice(0, 12) : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
      };
    }
    return payload;
  }

  function toSimulatorResult(apiRes, input) {
    var params = (input && input.params) || {};
    var attWoundedPct = params.attackerWoundedPct != null ? num(params.attackerWoundedPct) : 60;
    var priority = params.woundedPriority || 'proportional';
    var walkbackWarnPct = params.walkbackWarnPct != null ? num(params.walkbackWarnPct) : 55;

    var attStart = Math.round(num(apiRes.attacker && apiRes.attacker.sent && apiRes.attacker.sent.total));
    var defStart = Math.round(num(apiRes.defender && apiRes.defender.sent && apiRes.defender.sent.total));
    var attLoss = gridFromApi(apiRes.attacker && apiRes.attacker.lost && apiRes.attacker.lost.byTier);
    var defLoss = gridFromApi(apiRes.defender && apiRes.defender.lost && apiRes.defender.lost.byTier);
    var attLossPct = attStart ? (attLoss.total / attStart * 100) : 0;
    var defLossPct = defStart ? (defLoss.total / defStart * 100) : 0;

    var defInf = splitInfirmary(
      defLoss,
      input && input.defender && input.defender.infirmaryCapacity,
      input && input.defender && input.defender.currentWounded,
      priority
    );
    var attSplit = splitCasualtiesByPct(attLoss, attWoundedPct);

    var winner = apiRes.winner === 'attacker' ? 'attacker' : 'defender';
    var verdict, verdictDetail;
    if (attStart <= 0) {
      winner = 'defender'; verdict = 'No Attack'; verdictDetail = 'Attacker has no troops entered.';
    } else if (defStart <= 0) {
      winner = 'attacker'; verdict = 'Empty Target'; verdictDetail = 'Defender has no troops entered.';
    } else if (winner === 'attacker') {
      if (defInf.overflow) {
        verdict = 'BURN';
        verdictDetail = 'BattleSimDll: attacker wins in ' + apiRes.steps + ' steps. Estimated infirmary overflow: ' + defInf.deadTotal.toLocaleString('en-US') + ' reds.';
      } else {
        verdict = 'ATTACKER WINS';
        verdictDetail = 'BattleSimDll: attacker wins in ' + apiRes.steps + ' steps. All defender losses fit in entered infirmary beds.';
      }
    } else {
      verdict = 'WALKBACK';
      verdictDetail = 'BattleSimDll: defender holds after ' + apiRes.steps + ' steps.';
    }

    var trace = Array.isArray(apiRes.trace) ? apiRes.trace : [];
    var log = trace.map(function (pt) {
      var step = pt[0], aLost = pt[1], dLost = pt[2], stage = pt[3];
      return {
        round: step,
        stage: stage,
        attackerHits: [],
        defenderHits: [],
        defenderKilled: dLost,
        attackerKilled: aLost,
        attackerAlive: Math.max(0, attStart - aLost),
        defenderAlive: Math.max(0, defStart - dLost)
      };
    });

    return {
      version: 'BattleSimDll',
      engine: 'BattleSimDll',
      isLordsSim: true,
      mode: apiRes.mode || 'campo',
      seed: apiRes.seed || 1,
      resultado: apiRes.resultado,
      elapsedMs: apiRes.elapsedMs,
      params: {
        attackerWoundedPct: attWoundedPct,
        woundedPriority: priority,
        walkbackWarnPct: walkbackWarnPct
      },
      winner: winner,
      verdict: verdict,
      verdictDetail: verdictDetail,
      roundsFought: apiRes.steps || 0,
      walkbackRisk: attLossPct >= walkbackWarnPct && winner === 'attacker',
      attacker: {
        start: attStart,
        losses: attLoss,
        lossPct: attLossPct,
        wounded: attSplit.woundedTotal,
        dead: attSplit.deadTotal,
        casualtySplit: attSplit,
        formation: input && input.attacker && input.attacker.formation
      },
      defender: {
        start: defStart,
        losses: defLoss,
        lossPct: defLossPct,
        infirmary: defInf,
        formation: input && input.defender && input.defender.formation
      },
      counter: describeCounter(input && input.attacker && input.attacker.troops, input && input.defender && input.defender.troops, input && input.defender && input.defender.formation),
      wall: apiRes.wall || null,
      limits: Array.isArray(apiRes.limits) ? apiRes.limits : [],
      unwired: Array.isArray(apiRes.unwired) ? apiRes.unwired : [],
      log: log
    };
  }

  function getEndpoint(opts) {
    if (opts && opts.endpoint) return String(opts.endpoint).replace(/\/+$/, '');
    if (typeof root !== 'undefined' && root.OnlyLordsSimEndpoint) return String(root.OnlyLordsSimEndpoint).replace(/\/+$/, '');
    return DEFAULT_ENDPOINT;
  }

  async function simulateRemote(input, opts) {
    var endpoint = getEndpoint(opts);
    var payload = buildPayload(input, opts);
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, (opts && opts.timeoutMs) || 25000) : null;
    try {
      var resp = await fetch(endpoint + '/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      });
      var data = await resp.json().catch(function () { return null; });
      if (!resp.ok || !data || !data.ok) {
        var msg = (data && data.error) ? data.error : ('HTTP ' + resp.status);
        throw new Error('BattleSimDll server error: ' + msg);
      }
      return {
        raw: data,
        result: toSimulatorResult(data, input),
        endpoint: endpoint
      };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('BattleSimDll server timed out (cold start can take a few seconds — please retry).');
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchCatalog(opts) {
    var endpoint = getEndpoint(opts);
    var resp = await fetch(endpoint + '/api/catalog');
    if (!resp.ok) throw new Error('Catalog HTTP ' + resp.status);
    return resp.json();
  }

  var api = {
    DEFAULT_ENDPOINT: DEFAULT_ENDPOINT,
    buildPayload: buildPayload,
    toSimulatorResult: toSimulatorResult,
    simulateRemote: simulateRemote,
    fetchCatalog: fetchCatalog,
    splitInfirmary: splitInfirmary,
    splitCasualtiesByPct: splitCasualtiesByPct
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OnlyLordsSimClient = api;
})(typeof window !== 'undefined' ? window : globalThis);
