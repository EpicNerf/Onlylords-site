/*!
 * OnlyLords — Nerf'd Warbook
 * wonder-claims.js  (claim register for the EXPERIMENTAL wonder squad mode)
 *
 * Each guide claim is a test case: its evidence label, its source, the event order it
 * predicts, and a scenario. evaluate() runs the scenario through the experimental squad
 * engine and through model v1.1 and reports, per check:
 *   matches      - the squad model's event order fits the guide's story
 *   differs      - it does not
 *   cannot judge - the model lacks what the claim depends on (e.g. movement, hero positions),
 *                  or the claim is about timing before the battle
 * A "matches" here means "matches the guide's story in this uncalibrated model", never
 * "matches a real fight".
 */
(function (root) {
  'use strict';

  var W = root.OnlyLordsWonder || (typeof require === 'function' ? require('./wonder-squad-engine.js') : null);
  var P = root.OnlyLordsPresets || (typeof require === 'function' ? require('./presets.js') : null);

  var MIX = { 5: 0.6, 4: 0.4 };
  var SIZE = 4000000; // scenario assumption, not from a report

  function army(total, ratio) { return P.buildArmy(total, ratio, MIX); }
  function stats() { return JSON.parse(JSON.stringify(P.STAT_PROFILES.neutral_equal.stats)); }

  // Hero lineups used only to record hero counts per type and to add hero stats.
  // Which heroes stand for "an Inf hero" is a scenario choice.
  var HERO_SETS = {
    def_2inf: ['berserker', 'oath_keeper', 'black_crow', 'grove_guardian', 'barbarian'],
    def_1inf: ['berserker', 'black_crow', 'grove_guardian', 'barbarian', 'child_of_light'],
    def_0inf: ['black_crow', 'grove_guardian', 'death_archer', 'barbarian', 'child_of_light'],
    atk_055: ['black_crow', 'grove_guardian', 'death_archer', 'petite_devil', 'barbarian']
  };
  function heroes(setKey) {
    var roster = {};
    HERO_SETS[setKey].forEach(function (id) { roster[id] = { grade: 5 }; });
    return { lineup: HERO_SETS[setKey].slice(), roster: roster };
  }

  function side(troops, formation, extra) {
    var s = { troops: troops, formation: formation, stats: stats() };
    Object.keys(extra || {}).forEach(function (k) { s[k] = extra[k]; });
    return s;
  }

  var d424 = function (formation, extra) { return side(army(SIZE, { inf: 4, rng: 2, cav: 4 }), formation || 'rng_phalanx', extra); };
  var a055 = function (extra) { return side(army(SIZE - 50000, { rng: 1, cav: 1 }), 'inf_wedge', Object.assign({ buffers: { inf: { count: 50000, tier: 4 } }, heroes: heroes('atk_055') }, extra || {})); };
  var a208 = function (buf, formation) { return side(army(SIZE, { inf: 2, cav: 8 }), formation || 'rng_wedge', { buffers: { rng: { count: buf == null ? 20000 : buf, tier: 4 } } }); };
  var a442 = function () { return side(army(SIZE, { inf: 4, rng: 4, cav: 2 }), 'rng_phalanx'); };

  // ---------- observation helpers ----------
  function squadsOf(res, sideKey) { return (sideKey === 'attacker' ? res.attacker : res.defender).squads; }
  function find(res, id) { return res.attacker.squads.concat(res.defender.squads).filter(function (s) { return s.id === id; })[0]; }
  function deathTime(res, id) {
    for (var i = 0; i < res.timeline.length; i++) if (res.timeline[i].died.indexOf(id) >= 0) return res.timeline[i].t;
    return null;
  }
  function frontSquads(res, sideKey, type) {
    var list = squadsOf(res, sideKey).filter(function (s) { return !s.buffer; });
    var minRow = Math.min.apply(null, list.map(function (s) { return s.row; }));
    return list.filter(function (s) { return s.row === minRow && (!type || s.type === type); });
  }
  function isSide(s) { return s.lane === 0 || s.lane === 3; }
  function initialTarget(res, id) { var x = res.initialTargets.filter(function (t) { return t.squad === id; })[0]; return x ? x.target : null; }
  function firstRetarget(res, id) { return res.retargetLog.filter(function (e) { return e.squad === id; })[0] || null; }
  function typeAliveAt(res, sideKey, type, waveIdx) {
    var ids = squadsOf(res, sideKey).filter(function (s) { return s.type === type; }).map(function (s) { return s.id; });
    var row = res.timeline[waveIdx];
    if (!row) return ids.length ? 1 : 0;
    return row.squads.filter(function (s) { return ids.indexOf(s.id) >= 0; }).reduce(function (a, s) { return a + s.alive; }, 0);
  }

  var CHECKS = {
    // Side squads of the given attacker type start on the enemy front's side squads.
    sideSquadsHitSideFront: function (res, c) {
      var own = squadsOf(res, 'attacker').filter(function (s) { return s.type === c.type && isSide(s) && !s.buffer; });
      var front = frontSquads(res, 'defender');
      var rows = own.map(function (s) {
        var t = find(res, initialTarget(res, s.id));
        return { squad: s.id, target: t ? t.id : null, ok: !!t && isSide(t) && front.some(function (f) { return f.id === t.id; }) };
      });
      return { status: rows.length && rows.every(function (r) { return r.ok; }) ? 'matches' : 'differs', detail: rows.map(function (r) { return r.squad + ' -> ' + r.target; }).join(', ') };
    },
    // Two attacker squads share each enemy side squad ("two squads per side squad").
    twoPerSideSquad: function (res, c) {
      var own = squadsOf(res, 'attacker').filter(function (s) { return s.type === c.type && isSide(s) && !s.buffer; });
      var counts = {};
      own.forEach(function (s) { var t = initialTarget(res, s.id); counts[t] = (counts[t] || 0) + 1; });
      var keys = Object.keys(counts);
      var ok = own.length === 4 && keys.length === 2 && keys.every(function (k) { return counts[k] === 2; });
      return { status: ok ? 'matches' : 'differs', detail: keys.map(function (k) { return k + ' hit by ' + counts[k]; }).join(', ') };
    },
    // "Half the front" = 2 of the 4 front squads die, and they are the side squads.
    halfFrontIsTwoSideSquads: function (res) {
      var front = frontSquads(res, 'defender');
      var dead = front.filter(function (s) { return s.alive <= 0; });
      var firstDeadT = null;
      front.forEach(function (s) { var t = deathTime(res, s.id); if (t != null && (firstDeadT == null || t < firstDeadT)) firstDeadT = t; });
      if (firstDeadT == null) return { status: 'differs', detail: 'No defender front squad died.' };
      var diedFirst = front.filter(function (s) { return deathTime(res, s.id) === firstDeadT; });
      var ok = diedFirst.length === 2 && diedFirst.every(isSide);
      return { status: ok ? 'matches' : 'differs', detail: 'At ' + firstDeadT + ' s the defender front squads that died were ' + diedFirst.map(function (s) { return s.id; }).join(', ') + ' (front: ' + front.map(function (s) { return s.id + '@lane' + s.lane; }).join(', ') + '). Dead front squads by the end: ' + dead.length + ' of ' + front.length + '.' };
    },
    // After their first target dies, the attacker squads of a type go to a given enemy type.
    retargetGoesTo: function (res, c) {
      var own = squadsOf(res, 'attacker').filter(function (s) { return s.type === c.type && !s.buffer && (!c.sidesOnly || isSide(s)); });
      var rows = own.map(function (s) { var e = firstRetarget(res, s.id); return { squad: s.id, to: e ? e.newTarget : null, type: e ? e.newTargetType : null, t: e ? e.t : null }; });
      var withRt = rows.filter(function (r) { return r.to; });
      if (!withRt.length) return { status: 'differs', detail: 'No ' + c.type + ' squad retargeted: ' + rows.map(function (r) { return r.squad; }).join(', ') + ' kept their targets or died.' };
      var ok = withRt.every(function (r) { return r.type === c.toType; });
      return { status: ok ? 'matches' : 'differs', detail: rows.map(function (r) { return r.squad + (r.to ? ' -> ' + r.to + ' at ' + r.t + ' s' : ' (no retarget)'); }).join(', ') };
    },
    // Lock rule: every retarget's old target is dead at that time.
    lockUntilDead: function (res) {
      var bad = res.retargetLog.filter(function (e) {
        var row = res.timeline.filter(function (w) { return w.wave === e.wave; })[0];
        var t = row && row.squads.filter(function (s) { return s.id === e.oldTarget; })[0];
        return !t || t.alive > 0;
      });
      return { status: bad.length ? 'differs' : 'matches', detail: res.retargetLog.length + ' retargets, ' + bad.length + ' happened while the old target was alive.' };
    },
    // Which side's Ranged ran out first.
    rangedDiedFirst: function (res, c) {
      var aT = null, dT = null;
      squadsOf(res, 'attacker').filter(function (s) { return s.type === 'rng'; }).forEach(function (s) { var t = deathTime(res, s.id); if (t != null) aT = aT == null ? t : Math.max(aT, t); else aT = Infinity; });
      squadsOf(res, 'defender').filter(function (s) { return s.type === 'rng'; }).forEach(function (s) { var t = deathTime(res, s.id); if (t != null) dT = dT == null ? t : Math.max(dT, t); else dT = Infinity; });
      var first = aT === dT ? 'same time' : aT < dT ? 'attacker' : 'defender';
      return { status: first === c.side ? 'matches' : 'differs', detail: 'Attacker Ranged gone at ' + (aT === Infinity ? 'never' : aT + ' s') + '; defender Ranged gone at ' + (dT === Infinity ? 'never' : dT + ' s') + '. First: ' + first + '.' };
    },
    winnerIs: function (res, c) {
      if (res.endedBy === 'time') return { status: 'cannot judge', detail: 'Time ran out with both sides standing (winner rule: ' + (res.winnerRule || 'loss_pct') + ', called ' + res.winner + '; uncalibrated proxy, not a proven morale formula). Attacker losses ' + res.attacker.lossPct.toFixed(1) + '%, defender losses ' + res.defender.lossPct.toFixed(1) + '%.' };
      return { status: res.winner === c.winner ? 'matches' : 'differs', detail: 'Squad model winner: ' + res.winner + ' (' + res.endedBy + ').' };
    },
    cannotJudge: function (res, c) { return { status: 'cannot judge', detail: c.why }; }
  };

  var CLAIMS = [
    {
      id: 'C01', title: 'Side-wedge blast: Ranged in Inf Wedge kill the two side squads of the enemy front, then retarget to the type they beat',
      label: 'Creator consensus', source: 'Playbook 9.2 [YT15][YT16][YT20][R1]',
      predicts: 'Attacker side Ranged (two per side) hit the enemy side front squads. When those 2 of 4 front squads die, the Ranged retarget onto enemy Cav.',
      scenario: { attacker: side(army(SIZE, { rng: 1 }), 'inf_wedge', { buffers: { inf: { count: 8, tier: 1 }, cav: { count: 8, tier: 1 } } }), defender: d424('inf_phalanx') },
      checks: [
        { check: 'lockUntilDead', text: 'Squads keep a target until it is dead' },
        { check: 'sideSquadsHitSideFront', type: 'rng', text: 'Side Ranged start on the enemy side front squads' },
        { check: 'twoPerSideSquad', type: 'rng', text: 'Two Ranged squads per enemy side squad' },
        { check: 'halfFrontIsTwoSideSquads', text: 'The first front squads to die are the 2 side squads' },
        { check: 'retargetGoesTo', type: 'rng', toType: 'cav', text: 'Ranged retarget onto enemy Cav' }
      ]
    },
    {
      id: 'C02', title: '055 (Inf Wedge) vs 424 Rng Phalanx: side Ranged kill the two side Ranged squads, then retarget usually onto enemy Cav',
      label: 'Creator consensus', source: 'Playbook 9.3 [YT11][YT22]',
      predicts: 'Inf buffers go forward; 055 Cav moves ahead of its Ranged as the front; side Ranged kill the enemy two side Ranged squads; then retarget, usually onto enemy Cav.',
      scenario: { attacker: a055(), defender: d424('rng_phalanx', { heroes: heroes('def_2inf') }) },
      checks: [
        { check: 'lockUntilDead', text: 'Squads keep a target until it is dead' },
        { check: 'sideSquadsHitSideFront', type: 'rng', text: 'Side Ranged start on the enemy side Ranged squads' },
        { check: 'halfFrontIsTwoSideSquads', text: 'The first defender Ranged squads to die are the 2 side squads' },
        { check: 'retargetGoesTo', type: 'rng', toType: 'cav', text: 'Ranged retarget onto enemy Cav' },
        { check: 'cannotJudge', text: 'Cav moves in front of its Ranged', why: 'Movement is not modeled, so the Cav "brick wall" cannot be checked.' }
      ]
    },
    {
      id: 'C03', title: '055 is best vs a 424 with two Inf heroes, harder vs one, and a 424 with zero Inf heroes can stop it',
      label: 'Creator consensus (hero-position reason is one creator\'s hypothesis)', source: 'Playbook 4.4, 9.3 [YT10][YT11][YT12]',
      predicts: 'Outcome gets worse for 055 as the defender goes from two to one to zero Inf heroes, through squad positions.',
      variants: ['def_2inf', 'def_1inf', 'def_0inf'],
      scenario: { attacker: a055(), defender: d424('rng_phalanx') },
      checks: [
        { check: 'cannotJudge', text: 'Defender Inf hero count changes the 055 retarget', why: 'Heroes change stats only here. The hero-position effect is off by default and unproven, and these hero sets also differ in stats, so a difference in outcome cannot be credited to hero count.' }
      ]
    },
    {
      id: 'C04', title: '208 (Rng Wedge) vs 424 Rng Phalanx: the Cav deal with only the two side Ranged squads; after half the enemy Ranged die, 208 retargets onto enemy Inf',
      label: 'Creator consensus', source: 'Playbook 9.4 [YT13][YT12]',
      predicts: 'Cav on the sides kill the two side Ranged squads; Inf behind keeps hitting enemy Ranged; retarget onto enemy Inf.',
      scenario: { attacker: a208(20000), defender: d424('rng_phalanx') },
      checks: [
        { check: 'lockUntilDead', text: 'Squads keep a target until it is dead' },
        { check: 'sideSquadsHitSideFront', type: 'cav', text: 'Side Cav start on the enemy side Ranged squads' },
        { check: 'halfFrontIsTwoSideSquads', text: 'The first defender front squads to die are the 2 side squads' },
        { check: 'retargetGoesTo', type: 'cav', toType: 'inf', text: 'Cav retarget onto enemy Inf' }
      ]
    },
    {
      id: 'C05', title: '208 fails vs a defender in Rng Wedge',
      label: 'Creator consensus', source: 'Playbook 9.4 [YT13][R4]',
      predicts: 'Defender wins or 208 does clearly worse than vs Rng Phalanx.',
      scenario: { attacker: a208(20000), defender: d424('rng_wedge') },
      compareWith: 'C04',
      checks: [{ check: 'winnerIs', winner: 'defender', text: 'Defender holds' }]
    },
    {
      id: 'C06', title: '208 fails vs a defender in Cav Phalanx',
      label: 'Creator consensus', source: 'Playbook 9.4 [YT13]',
      predicts: 'Defender holds.',
      scenario: { attacker: a208(20000), defender: d424('cav_phalanx') },
      checks: [{ check: 'winnerIs', winner: 'defender', text: 'Defender holds' }]
    },
    {
      id: 'C07', title: '208 Ranged buffer amount is contested (~2k, ~20k, 50-100k)',
      label: 'Contested', source: 'Playbook 9.1 [YT13][YT24][YT27]',
      predicts: 'No agreed amount; run each as its own scenario.',
      variants: [2000, 20000, 50000, 100000],
      scenario: { attacker: a208(20000), defender: d424('rng_phalanx') },
      checks: [{ check: 'lockUntilDead', text: 'Squads keep a target until it is dead' }]
    },
    {
      id: 'C08', title: '442 Rng Phalanx vs 424 Rng Phalanx: if 424\'s Ranged die before half of 442\'s Ranged die, 442 keeps its middle Ranged and wins',
      label: 'Tested by one creator, repeated', source: 'Playbook 2.1 [YT3]',
      predicts: 'Timing: defender (424) Ranged gone before the attacker (442) loses half its Ranged; then 442 wins.',
      scenario: { attacker: a442(), defender: d424('rng_phalanx') },
      checks: [
        { check: 'rangedDiedFirst', side: 'defender', text: '424 Ranged die first' },
        { check: 'winnerIs', winner: 'attacker', text: '442 wins' },
        { check: 'cannotJudge', text: 'Middle Ranged squad survives because of positions', why: 'Depends on movement and squad positions, which are not modeled.' }
      ]
    },
    {
      id: 'C09', title: 'Rng Phalanx mirror: the side whose own Ranged dies first tends to win (holder with less Ranged)',
      label: 'Tested by creators; deliberate recall is one creator', source: 'Playbook 9.7 [YT9][YT24][YT29]',
      predicts: 'The side with less Ranged loses its Ranged first and tends to win.',
      scenario: { attacker: d424('rng_phalanx'), defender: side(army(3500000, { inf: 4, rng: 1.2, cav: 4 }), 'rng_phalanx') },
      checks: [
        { check: 'rangedDiedFirst', side: 'defender', text: 'Holder with less Ranged loses its Ranged first' },
        { check: 'winnerIs', winner: 'defender', text: 'Holder wins' }
      ]
    },
    {
      id: 'C10', title: 'Mix-vs-mix formation cycle: Inf Phalanx beats Cav Phalanx, Cav Phalanx beats Rng Phalanx, Rng Phalanx beats Inf Phalanx',
      label: 'Tested by creators, gamble caveat', source: 'Playbook 3.3 [YT1][YT8][YT29]',
      predicts: 'Attacker wins each pairing at equal stats.',
      variants: [['inf_phalanx', 'cav_phalanx'], ['cav_phalanx', 'rng_phalanx'], ['rng_phalanx', 'inf_phalanx']],
      scenario: { attacker: d424('inf_phalanx'), defender: d424('cav_phalanx') },
      checks: [{ check: 'winnerIs', winner: 'attacker', text: 'Attacker wins' }]
    },
    {
      id: 'P01', title: 'Before the battle: carpeting, solos as cover, timer trick, double/triple rallies, late swaps, refills, recalls',
      label: 'Consensus or anecdotal', source: 'Playbook 7',
      predicts: 'These change what each side starts the battle with, or when rallies land. None of the sources describe changing anything during the 40 s battle.',
      notSimulated: true,
      scenario: null,
      checks: [{ check: 'cannotJudge', text: 'Pre-battle timing', why: 'Not a during-battle action. Modeled only as different starting setups or separate fights, which this register does not yet include.' }]
    }
  ];

  function runScenario(scn, options) {
    var input = { attacker: scn.attacker, defender: scn.defender, options: options || {} };
    return W.compare(input);
  }

  function evalChecks(claim, cmp) {
    return claim.checks.map(function (c) {
      var r = CHECKS[c.check](cmp.squad, c);
      return { text: c.text, status: r.status, detail: r.detail };
    });
  }

  function summary(cmp) {
    return {
      v11: { winner: cmp.v11.winner, verdict: cmp.v11.verdict, attackerLossPct: Math.round(cmp.v11.attackerLossPct * 10) / 10, defenderLossPct: Math.round(cmp.v11.defenderLossPct * 10) / 10 },
      squad: { winner: cmp.squad.winner, endedBy: cmp.squad.endedBy, attackerLossPct: Math.round(cmp.squad.attacker.lossPct * 10) / 10, defenderLossPct: Math.round(cmp.squad.defender.lossPct * 10) / 10, retargets: cmp.squad.retargetLog.length },
      disagreeOnWinner: cmp.disagreeOnWinner
    };
  }

  function evaluate(options) {
    return CLAIMS.map(function (claim) {
      var out = { id: claim.id, title: claim.title, label: claim.label, source: claim.source, predicts: claim.predicts, runs: [] };
      if (claim.notSimulated) {
        out.runs.push({ variant: 'not simulated', checks: claim.checks.map(function (c) { return { text: c.text, status: 'cannot judge', detail: c.why }; }) });
        return out;
      }
      var variants = claim.variants || [null];
      variants.forEach(function (v) {
        var scn = JSON.parse(JSON.stringify(claim.scenario));
        var name = 'default';
        if (claim.id === 'C03') { scn.defender.heroes = heroes(v); name = v.replace('def_', 'defender ') + ' Inf heroes'; }
        if (claim.id === 'C07') { scn.attacker.buffers.rng.count = v; name = v.toLocaleString('en-US') + ' Rng buffers'; }
        if (claim.id === 'C10') { scn.attacker.formation = v[0]; scn.defender.formation = v[1]; name = v[0] + ' vs ' + v[1]; }
        var cmp = runScenario(scn, options);
        out.runs.push({ variant: name, summary: summary(cmp), checks: evalChecks(claim, cmp), result: cmp });
      });
      return out;
    });
  }

  var api = { CLAIMS: CLAIMS, evaluate: evaluate, HERO_SETS: HERO_SETS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OnlyLordsWonderClaims = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
