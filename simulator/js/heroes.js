/*!
 * OnlyLords — heroes.js
 * Scout v1.6.13 profile import, per-hero Armament stats, 5-hero lineup math,
 * and a fast greedy/exhaustive lineup optimizer.
 *
 * Boost Info war stats stay separate from hero Armament stats.
 * Army ATK/DEF/HP apply to every troop type. Typed stats apply to that type only.
 * Non-combat Armament rows (Training Speed, Trap Max HP, Army Travel Speed, …)
 * are kept for display and ignored in rally combat math.
 *
 * Works as a browser classic <script> (window.OnlyLordsHeroes) and as a CommonJS module.
 */
(function (root) {
  'use strict';

  var TYPES = ['inf', 'rng', 'cav', 'siege'];
  var LINEUP_SIZE = 5;
  var GRADE_NAMES = { 1: 'White', 2: 'Green', 3: 'Blue', 4: 'Purple', 5: 'Gold' };

  var SKILL_TABLES = {
    armyAtk: [1, 2, 4, 8, 20],
    armyHp: [1.25, 2.5, 5, 10, 25],
    armyDef: [1.25, 2.5, 5, 10, 25],
    typedAtk: [1.5, 3, 6, 12, 30],
    typedHp: [2.5, 5, 10, 20, 50],
    typedDef: [2.5, 5, 10, 20, 50],
    siegeAtk: [2.5, 5, 10, 20, 50],
    siegeHp: [3.75, 7.5, 15, 30, 75],
    siegeDef: [3.75, 7.5, 15, 30, 75],
    trapHp: [3.75, 7.5, 15, 30, 75],
    trapAtk: [1.5, 3, 6, 12, 30],
    trapDef: [3.75, 7.5, 15, 30, 75],
    // 11K / special deployed tables
    armyHp11k: [1.5, 3, 6, 12, 30],
    typedAtk11k: [3, 6, 12, 24, 60],
    chaosArmyDef: [1.5, 3, 6, 12, 30],
    chaosArmyAtk: [1.25, 2.5, 5, 10, 25],
    etherealArmyHp: [1.5, 3, 6, 12, 25]
  };

  function skill(stat, table) { return { stat: stat, table: table }; }

  // OnlyLords Scout LeadRosterStore IDs (48). Extra notable war heroes follow.
  var SCOUT_HERO_IDS = [
    'barbarian', 'berserker', 'black_crow', 'bombin_goblin', 'boommeister', 'chaos_dragon',
    'child_of_light', 'chronicler', 'cursed_hunter', 'dark_follower', 'dark_magister', 'death_archer',
    'death_knight', 'demon_slayer', 'don_guapo', 'dream_witch', 'elementalist', 'ethereal_guide',
    'femme_fatale', 'grim_wolf', 'grove_guardian', 'incinerator', 'lore_weaver', 'mastercook',
    'night_raven', 'oath_keeper', 'petite_devil', 'prima_donna', 'prince_of_thieves', 'rose_knight',
    'sage_of_storms', 'scarlet_bolt', 'sea_squire', 'shade', 'shape_shifter', 'snail_princess',
    'snow_queen', 'songstress_of_the_sea', 'soul_forger', 'steambot', 'storm_fox', 'big_guy',
    'tracker', 'trickster', 'twilight_priestess', 'vengeful_centaur', 'watcher', 'witch_doll'
  ];

  var ID_ALIASES = { the_big_guy: 'big_guy', stellina: 'stellina_unicorno' };

  // Deployed combat Battle Skills only. Tactics, admin, trap, wall, counter, and
  // passive Blessing skills are omitted so they are not double-counted from Boost Info.
  var HERO_CATALOG = {
    lore_weaver: { id: 'lore_weaver', name: 'Lore Weaver', type: 'cav', skills: [skill('Army Max HP', 'armyHp'), skill('Army DEF', 'armyDef'), skill('Army ATK', 'armyAtk')] },
    songstress_of_the_sea: { id: 'songstress_of_the_sea', name: 'Songstress of the Sea', type: 'rng', skills: [skill('Army Max HP', 'armyHp'), skill('Army DEF', 'armyDef'), skill('Army ATK', 'armyAtk')] },
    storm_fox: { id: 'storm_fox', name: 'Storm Fox', type: 'cav', skills: [skill('Army Max HP', 'armyHp'), skill('Army ATK', 'armyAtk')] },
    watcher: { id: 'watcher', name: 'Watcher', type: 'inf', skills: [skill('Army Max HP', 'armyHp'), skill('Army ATK', 'armyAtk')] },
    rose_knight: { id: 'rose_knight', name: 'Rose Knight', type: 'cav', skills: [skill('Cavalry Max HP', 'typedHp'), skill('Army ATK', 'armyAtk')] },
    bombin_goblin: { id: 'bombin_goblin', name: "Bombin' Goblin", type: 'rng', skills: [skill('Army ATK', 'armyAtk')] },
    don_guapo: { id: 'don_guapo', name: 'Don Guapo', type: 'cav', skills: [skill('Cavalry ATK', 'typedAtk')] },
    child_of_light: { id: 'child_of_light', name: 'Child of Light', type: 'cav', skills: [skill('Cavalry Max HP', 'typedHp'), skill('Cavalry ATK', 'typedAtk')] },
    night_raven: { id: 'night_raven', name: 'Night Raven', type: 'cav', skills: [skill('Cavalry DEF', 'typedDef'), skill('Cavalry ATK', 'typedAtk')] },
    death_knight: { id: 'death_knight', name: 'Death Knight', type: 'cav', skills: [skill('Cavalry DEF', 'typedDef'), skill('Cavalry Max HP', 'typedHp')] },
    sage_of_storms: { id: 'sage_of_storms', name: 'Sage of Storms', type: 'cav', skills: [skill('Cavalry DEF', 'typedDef')] },
    demon_slayer: { id: 'demon_slayer', name: 'Demon Slayer', type: 'inf', skills: [skill('Infantry Max HP', 'typedHp'), skill('Infantry ATK', 'typedAtk')] },
    oath_keeper: { id: 'oath_keeper', name: 'Oath Keeper', type: 'inf', skills: [skill('Infantry Max HP', 'typedHp'), skill('Infantry ATK', 'typedAtk')] },
    sea_squire: { id: 'sea_squire', name: 'Sea Squire', type: 'inf', skills: [skill('Infantry ATK', 'typedAtk')] },
    soul_forger: { id: 'soul_forger', name: 'Soul Forger', type: 'inf', skills: [skill('Infantry ATK', 'typedAtk')] },
    scarlet_bolt: { id: 'scarlet_bolt', name: 'Scarlet Bolt', type: 'inf', skills: [skill('Infantry DEF', 'typedDef')] },
    shade: { id: 'shade', name: 'Shade', type: 'inf', skills: [skill('Infantry DEF', 'typedDef')] },
    tracker: { id: 'tracker', name: 'Tracker', type: 'rng', skills: [skill('Ranged DEF', 'typedDef'), skill('Ranged ATK', 'typedAtk')] },
    petite_devil: { id: 'petite_devil', name: 'Petite Devil', type: 'rng', skills: [skill('Ranged Max HP', 'typedHp'), skill('Ranged ATK', 'typedAtk')] },
    snow_queen: { id: 'snow_queen', name: 'Snow Queen', type: 'rng', skills: [skill('Ranged Max HP', 'typedHp'), skill('Ranged ATK', 'typedAtk')] },
    black_crow: { id: 'black_crow', name: 'Black Crow', type: 'rng', skills: [skill('Ranged Max HP', 'typedHp'), skill('Ranged DEF', 'typedDef')] },
    death_archer: { id: 'death_archer', name: 'Death Archer', type: 'rng', skills: [skill('Ranged ATK', 'typedAtk')] },
    incinerator: { id: 'incinerator', name: 'Incinerator', type: 'siege', skills: [skill('Siege Engine Max HP', 'siegeHp'), skill('Siege Engine ATK', 'siegeAtk')] },
    elementalist: { id: 'elementalist', name: 'Elementalist', type: 'siege', skills: [skill('Siege Engine DEF', 'siegeDef'), skill('Siege Engine ATK', 'siegeAtk')] },
    prima_donna: { id: 'prima_donna', name: 'Prima Donna', type: 'siege', skills: [skill('Siege Engine Max HP', 'siegeHp'), skill('Siege Engine DEF', 'siegeDef'), skill('Siege Engine ATK', 'siegeAtk')] },
    trickster: { id: 'trickster', name: 'Trickster', type: 'rng', skills: [] },
    barbarian: { id: 'barbarian', name: 'Barbarian', type: 'cav', skills: [skill('Cavalry Max HP', 'typedHp'), skill('Army DEF', 'armyDef'), skill('Cavalry ATK', 'typedAtk')] },
    berserker: { id: 'berserker', name: 'Berserker', type: 'inf', skills: [skill('Army Max HP', 'armyHp'), skill('Army DEF', 'armyDef'), skill('Army ATK', 'armyAtk')] },
    boommeister: { id: 'boommeister', name: 'Boommeister', type: 'rng', skills: [] },
    chaos_dragon: { id: 'chaos_dragon', name: 'Chaos Dragon', type: 'cav', skills: [skill('Army DEF', 'chaosArmyDef'), skill('Army ATK', 'chaosArmyAtk')] },
    chronicler: { id: 'chronicler', name: 'Chronicler', type: 'rng', skills: [] },
    cursed_hunter: { id: 'cursed_hunter', name: 'Cursed Hunter', type: 'inf', skills: [skill('Infantry ATK', 'typedAtk')] },
    dark_magister: { id: 'dark_magister', name: 'Dark Magister', type: 'rng', skills: [skill('Army Max HP', 'armyHp11k'), skill('Cavalry ATK', 'typedAtk11k'), skill('Ranged ATK', 'typedAtk11k')] },
    dream_witch: { id: 'dream_witch', name: 'Dream Witch', type: 'rng', skills: [skill('Army Max HP', 'armyHp'), skill('Army ATK', 'armyAtk')] },
    ethereal_guide: { id: 'ethereal_guide', name: 'Ethereal Guide', type: 'rng', skills: [skill('Army Max HP', 'etherealArmyHp'), skill('Ranged DEF', 'typedDef'), skill('Ranged ATK', 'typedAtk')] },
    femme_fatale: { id: 'femme_fatale', name: 'Femme Fatale', type: 'inf', skills: [skill('Army DEF', 'armyDef'), skill('Infantry ATK', 'typedAtk')] },
    grim_wolf: { id: 'grim_wolf', name: 'Grim Wolf', type: 'inf', skills: [skill('Army Max HP', 'armyHp'), skill('Infantry DEF', 'typedDef'), skill('Infantry ATK', 'typedAtk')] },
    grove_guardian: { id: 'grove_guardian', name: 'Grove Guardian', type: 'rng', skills: [skill('Ranged Max HP', 'typedHp'), skill('Ranged DEF', 'typedDef'), skill('Ranged ATK', 'typedAtk')] },
    mastercook: { id: 'mastercook', name: 'Mastercook', type: 'rng', skills: [skill('Ranged Max HP', 'typedHp'), skill('Army DEF', 'armyDef'), skill('Ranged ATK', 'typedAtk')] },
    prince_of_thieves: { id: 'prince_of_thieves', name: 'Prince of Thieves', type: 'inf', skills: [skill('Army DEF', 'armyDef'), skill('Army ATK', 'armyAtk')] },
    shape_shifter: { id: 'shape_shifter', name: 'Shape Shifter', type: 'cav', skills: [skill('Army Max HP', 'armyHp11k'), skill('Infantry ATK', 'typedAtk11k'), skill('Cavalry ATK', 'typedAtk11k')] },
    pegasus: { id: 'pegasus', name: 'Pegasus', type: 'inf', skills: [skill('Army Max HP', 'armyHp'), skill('Infantry DEF', 'typedDef'), skill('Infantry ATK', 'typedAtk')] },
    stellina_unicorno: { id: 'stellina_unicorno', name: 'Stellina Unicorno™', type: 'cav', skills: [skill('Cavalry Max HP', 'typedHp'), skill('Army DEF', 'armyDef'), skill('Cavalry ATK', 'typedAtk')] },
    snail_princess: { id: 'snail_princess', name: 'Snail Princess', type: 'rng', skills: [skill('Ranged ATK', 'typedAtk')] },
    steambot: { id: 'steambot', name: 'Steambot', type: 'cav', skills: [skill('Cavalry Max HP', 'typedHp'), skill('Cavalry DEF', 'typedDef'), skill('Cavalry ATK', 'typedAtk')] },
    twilight_priestess: { id: 'twilight_priestess', name: 'Twilight Priestess', type: 'inf', skills: [skill('Infantry Max HP', 'typedHp'), skill('Infantry DEF', 'typedDef'), skill('Infantry ATK', 'typedAtk')] },
    vengeful_centaur: { id: 'vengeful_centaur', name: 'Vengeful Centaur', type: 'cav', skills: [skill('Army DEF', 'armyDef'), skill('Cavalry ATK', 'typedAtk')] },
    witch_doll: { id: 'witch_doll', name: 'Witch Doll', type: 'cav', skills: [] },
    big_guy: { id: 'big_guy', name: 'The Big Guy', type: 'inf', skills: [skill('Infantry DEF', 'typedDef'), skill('Infantry ATK', 'typedAtk')] },
    dark_follower: { id: 'dark_follower', name: 'Dark Follower', type: 'siege', skills: [] },
    lightweaver: { id: 'lightweaver', name: 'Lightweaver', type: 'inf', skills: [skill('Army Max HP', 'armyHp11k'), skill('Ranged ATK', 'typedAtk11k'), skill('Infantry ATK', 'typedAtk11k')] },
    holy_sword: { id: 'holy_sword', name: 'Holy Sword', type: 'inf', skills: [skill('Infantry Max HP', 'typedHp'), skill('Infantry ATK', 'typedAtk')] }
  };

  var NAME_TO_ID = {};
  Object.keys(HERO_CATALOG).forEach(function (id) {
    NAME_TO_ID[normalizeKey(HERO_CATALOG[id].name)] = id;
    NAME_TO_ID[id] = id;
  });
  Object.keys(ID_ALIASES).forEach(function (alias) { NAME_TO_ID[alias] = ID_ALIASES[alias]; });

  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function normalizeKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); }

  function emptyTyped() {
    return { inf: { atk: 0, def: 0, hp: 0 }, rng: { atk: 0, def: 0, hp: 0 }, cav: { atk: 0, def: 0, hp: 0 }, siege: { atk: 0, def: 0, hp: 0 } };
  }
  function emptyArmy() { return { atk: 0, def: 0, hp: 0 }; }
  function emptyBonuses() { return { army: emptyArmy(), typed: emptyTyped(), ignored: [] }; }

  function noBonuses() {
    return { skins: { on: false, atk: 0, def: 0, hp: 0 }, artifacts: { on: false, atk: 0, def: 0, hp: 0 }, familiars: { on: false, atk: 0, def: 0, hp: 0 } };
  }

  function normalizeStats(stats) {
    stats = stats || {};
    var typedIn = stats.typed || {};
    var armyIn = stats.army || {};
    var out = { typed: emptyTyped(), army: emptyArmy(), bonuses: stats.bonuses ? clone(stats.bonuses) : noBonuses() };
    TYPES.forEach(function (ty) {
      var t = typedIn[ty] || {};
      out.typed[ty] = { atk: num(t.atk), def: num(t.def), hp: num(t.hp) };
    });
    out.army = { atk: num(armyIn.atk), def: num(armyIn.def), hp: num(armyIn.hp) };
    ['skins', 'artifacts', 'familiars'].forEach(function (k) {
      if (!out.bonuses[k]) out.bonuses[k] = { on: false, atk: 0, def: 0, hp: 0 };
    });
    return out;
  }

  function addBonuses(into, add) {
    into.army.atk += num(add.army && add.army.atk);
    into.army.def += num(add.army && add.army.def);
    into.army.hp += num(add.army && add.army.hp);
    TYPES.forEach(function (ty) {
      var t = (add.typed && add.typed[ty]) || {};
      into.typed[ty].atk += num(t.atk);
      into.typed[ty].def += num(t.def);
      into.typed[ty].hp += num(t.hp);
    });
    if (add.ignored && add.ignored.length) into.ignored = (into.ignored || []).concat(add.ignored);
    return into;
  }

  function applyBonusesToStats(stats, bonuses) {
    var out = normalizeStats(stats);
    bonuses = bonuses || emptyBonuses();
    out.army.atk += num(bonuses.army && bonuses.army.atk);
    out.army.def += num(bonuses.army && bonuses.army.def);
    out.army.hp += num(bonuses.army && bonuses.army.hp);
    TYPES.forEach(function (ty) {
      var t = (bonuses.typed && bonuses.typed[ty]) || {};
      out.typed[ty].atk += num(t.atk);
      out.typed[ty].def += num(t.def);
      out.typed[ty].hp += num(t.hp);
    });
    return out;
  }

  function effectiveFromStats(stats) {
    stats = normalizeStats(stats);
    var out = {};
    TYPES.forEach(function (ty) {
      out[ty] = {
        atk: stats.typed[ty].atk + stats.army.atk,
        def: stats.typed[ty].def + stats.army.def,
        hp: stats.typed[ty].hp + stats.army.hp
      };
    });
    return out;
  }

  // ---------- Armament stat labels ----------
  var TYPE_ALIASES = {
    army: 'army',
    infantry: 'inf', inf: 'inf',
    ranged: 'rng', rng: 'rng', archer: 'rng', archery: 'rng',
    cavalry: 'cav', cav: 'cav',
    siege: 'siege', siegeengine: 'siege', siege_engine: 'siege'
  };
  var STAT_ALIASES = {
    atk: 'atk', attack: 'atk',
    def: 'def', defense: 'def', defence: 'def',
    hp: 'hp', maxhp: 'hp', health: 'hp', 'max_hp': 'hp'
  };

  function compactLabel(label) {
    return String(label || '').toLowerCase().replace(/%/g, '').replace(/[^a-z0-9]+/g, '');
  }

  function parseCombatLabel(label) {
    var raw = String(label || '').trim();
    if (!raw) return null;
    var compact = compactLabel(raw);
    var typeKey = null, statKey = null;
    var typeNames = ['siegeengine', 'infantry', 'cavalry', 'ranged', 'army', 'siege', 'cav', 'inf', 'rng'];
    for (var i = 0; i < typeNames.length; i++) {
      if (compact.indexOf(typeNames[i]) === 0) { typeKey = typeNames[i]; break; }
    }
    if (!typeKey) return null;
    var rest = compact.slice(typeKey.length);
    if (STAT_ALIASES[rest]) statKey = STAT_ALIASES[rest];
    else if (rest === 'maxhp' || rest === 'hp') statKey = 'hp';
    if (!statKey) return null;
    var scope = TYPE_ALIASES[typeKey];
    if (!scope) return null;
    return { scope: scope, stat: statKey, combat: true, label: raw };
  }

  function isCombatLabel(label) { return !!parseCombatLabel(label); }

  function canonicalCombatLabel(parsed) {
    if (!parsed) return '';
    var typeName = parsed.scope === 'army' ? 'Army' : parsed.scope === 'inf' ? 'Infantry' : parsed.scope === 'rng' ? 'Ranged' : parsed.scope === 'cav' ? 'Cavalry' : 'Siege Engine';
    var statName = parsed.stat === 'atk' ? 'ATK' : parsed.stat === 'def' ? 'DEF' : 'Max HP';
    return typeName + ' ' + statName;
  }

  function bonusesFromTotals(totals) {
    var out = emptyBonuses();
    if (!totals) return out;
    Object.keys(totals).forEach(function (label) {
      var pct = num(totals[label]);
      var parsed = parseCombatLabel(label);
      if (!parsed) {
        if (label) out.ignored.push({ stat: label, pct: pct });
        return;
      }
      if (parsed.scope === 'army') out.army[parsed.stat] += pct;
      else out.typed[parsed.scope][parsed.stat] += pct;
    });
    return out;
  }

  function roundStat(n) { return Math.round(num(n) * 10000) / 10000; }

  function lineStat(line) {
    if (!line || typeof line !== 'object') return '';
    if (line.stat != null && line.stat !== '') return String(line.stat);
    if (line.label != null && line.label !== '') return String(line.label);
    if (line.name != null && line.name !== '') return String(line.name);
    if (line.key != null && line.key !== '') return String(line.key);
    return '';
  }

  function linePct(line) {
    if (!line || typeof line !== 'object') return 0;
    if (line.pct != null && line.pct !== '') return num(line.pct);
    if (line.value != null && line.value !== '') return num(line.value);
    if (line.percent != null && line.percent !== '') return num(line.percent);
    if (line.bonus != null && line.bonus !== '') return num(line.bonus);
    return 0;
  }

  function normalizeArmamentLine(line) {
    var stat = lineStat(line);
    if (!stat) return null;
    return { stat: stat, pct: linePct(line) };
  }

  function totalsFromLines(lines) {
    var totals = {};
    (lines || []).forEach(function (line) {
      var normalized = normalizeArmamentLine(line);
      if (!normalized) return;
      totals[normalized.stat] = roundStat((totals[normalized.stat] || 0) + normalized.pct);
    });
    return totals;
  }

  function totalsFromMap(map) {
    if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
    var totals = {};
    var found = false;
    Object.keys(map).forEach(function (key) {
      if (map[key] == null || typeof map[key] === 'object') return;
      totals[key] = num(map[key]);
      found = true;
    });
    return found ? totals : null;
  }

  function linesFromArmament(raw) {
    if (Array.isArray(raw)) return raw.map(normalizeArmamentLine).filter(Boolean);
    if (!raw || typeof raw !== 'object') return [];
    if (Array.isArray(raw.lines)) return raw.lines.map(normalizeArmamentLine).filter(Boolean);
    if (Array.isArray(raw.stats)) return raw.stats.map(normalizeArmamentLine).filter(Boolean);
    if (Array.isArray(raw.bonuses)) return raw.bonuses.map(normalizeArmamentLine).filter(Boolean);
    if (Array.isArray(raw.rows)) return raw.rows.map(normalizeArmamentLine).filter(Boolean);
    return [];
  }

  function summarizeArmament(arm) {
    if (!arm) return '';
    var name = arm.name || 'Armament';
    var rating = arm.rating != null && arm.rating !== '' ? ' (' + arm.rating + ')' : '';
    var parts = [];
    var totals = arm.totals || totalsFromLines(arm.lines);
    Object.keys(totals).forEach(function (label) {
      var parsed = parseCombatLabel(label);
      var short = parsed ? ((parsed.scope === 'army' ? 'Army' : parsed.scope === 'inf' ? 'Inf' : parsed.scope === 'rng' ? 'Rng' : parsed.scope === 'cav' ? 'Cav' : 'Siege') + ' ' + (parsed.stat === 'hp' ? 'HP' : parsed.stat.toUpperCase())) : label;
      parts.push(short + ' +' + roundPct(totals[label]) + '%');
    });
    return name + rating + (parts.length ? ' · ' + parts.join(', ') : '');
  }

  function roundPct(n) {
    var x = Math.round(num(n) * 100) / 100;
    return String(x);
  }

  function normalizeArmament(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var lines = linesFromArmament(raw);
    var totals;
    if (lines.length) totals = totalsFromLines(lines);
    else if (!Array.isArray(raw) && raw.totals && typeof raw.totals === 'object') totals = clone(raw.totals);
    else if (!Array.isArray(raw)) totals = totalsFromMap(raw.stats) || totalsFromMap(raw.bonuses) || totalsFromMap(raw.totals) || {};
    else totals = {};
    Object.keys(totals).forEach(function (k) { totals[k] = num(totals[k]); });
    var arm = {
      name: !Array.isArray(raw) && raw.name ? String(raw.name) : 'Armament',
      rating: Array.isArray(raw) || raw.rating == null || raw.rating === '' ? null : num(raw.rating),
      lines: lines,
      totals: totals,
      summary: ''
    };
    arm.summary = summarizeArmament(arm);
    return arm;
  }

  function twoTenCavAtkArmament() {
    return normalizeArmament({
      name: 'What-if: two 10% Cav ATK',
      rating: null,
      lines: [{ stat: 'Cavalry ATK', pct: 10 }, { stat: 'Cavalry ATK', pct: 10 }],
      summary: ''
    });
  }

  // ---------- Boost Info war stats ----------
  function readStatBlock(src, keys) {
    if (!src || typeof src !== 'object') return null;
    for (var i = 0; i < keys.length; i++) {
      if (src[keys[i]] && typeof src[keys[i]] === 'object') return src[keys[i]];
    }
    return null;
  }

  function parseBoostInfoStats(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.typed || raw.army) return normalizeStats(raw);

    var out = normalizeStats({});
    var found = false;
    function takeTyped(ty, aliases) {
      var block = readStatBlock(raw, aliases);
      if (!block) return;
      found = true;
      out.typed[ty] = { atk: num(block.atk != null ? block.atk : block.ATK), def: num(block.def != null ? block.def : block.DEF), hp: num(block.hp != null ? block.hp : (block.maxHp != null ? block.maxHp : block.HP)) };
    }
    takeTyped('inf', ['inf', 'infantry', 'Infantry']);
    takeTyped('rng', ['rng', 'ranged', 'Ranged']);
    takeTyped('cav', ['cav', 'cavalry', 'Cavalry']);
    takeTyped('siege', ['siege', 'siegeEngine', 'Siege Engine', 'Siege']);
    var army = readStatBlock(raw, ['army', 'Army']);
    if (army) {
      found = true;
      out.army = { atk: num(army.atk != null ? army.atk : army.ATK), def: num(army.def != null ? army.def : army.DEF), hp: num(army.hp != null ? army.hp : (army.maxHp != null ? army.maxHp : army.HP)) };
    }

    Object.keys(raw).forEach(function (label) {
      if (raw[label] == null || typeof raw[label] === 'object') return;
      var parsed = parseCombatLabel(label);
      if (!parsed) return;
      found = true;
      if (parsed.scope === 'army') out.army[parsed.stat] = num(raw[label]);
      else out.typed[parsed.scope][parsed.stat] = num(raw[label]);
    });
    return found ? out : normalizeStats(raw);
  }

  // ---------- heroes ----------
  function catalogId(hero) {
    if (!hero) return '';
    var rawId = hero.id ? String(hero.id) : '';
    if (rawId && ID_ALIASES[rawId]) return ID_ALIASES[rawId];
    if (rawId && HERO_CATALOG[rawId]) return rawId;
    var fromName = NAME_TO_ID[normalizeKey(hero.name || hero.id)];
    if (fromName && ID_ALIASES[fromName]) return ID_ALIASES[fromName];
    return fromName || rawId || normalizeKey(hero.name);
  }

  function lookupCatalog(hero) {
    var id = catalogId(hero);
    return HERO_CATALOG[id] || null;
  }

  function parseGradeNumber(value) {
    if (value == null || value === '') return null;
    var n = Number(value);
    if (isFinite(n) && n >= 1 && n <= 5) return Math.max(1, Math.min(5, Math.round(n)));
    var s = String(value).toLowerCase();
    if (s.indexOf('gold') >= 0 || s.indexOf('legend') >= 0) return 5;
    if (s.indexOf('purple') >= 0 || s.indexOf('epic') >= 0) return 4;
    if (s.indexOf('blue') >= 0 || s.indexOf('rare') >= 0) return 3;
    if (s.indexOf('green') >= 0 || s.indexOf('uncommon') >= 0) return 2;
    if (s.indexOf('white') >= 0 || s.indexOf('common') >= 0) return 1;
    return null;
  }

  function gradeIndex(hero) {
    var parsed = parseGradeNumber(hero && hero.grade);
    if (parsed == null) parsed = parseGradeNumber(hero && hero.gradeName);
    return parsed ? parsed - 1 : 0;
  }

  // Live BattleSimDll treats hero grade 0 the same as Common/White (s=1), not Gold.
  // Scout grade 0 is kept as unknown and ranked at that Common skill table.
  function battleSimGrade(hero) {
    if (!hero) return 5;
    if (hero.gradeUnknown || num(hero.grade) <= 0) return 1;
    var parsed = parseGradeNumber(hero.grade);
    if (parsed == null) parsed = parseGradeNumber(hero.gradeName);
    return parsed || 5;
  }

  // Scout scans often save hero level as 0 when level was not read.
  // BattleSimDll ignores hero level (uses hero ID + grade only), so a saved level of 0
  // must not turn deployed hero skills off. Saved hero.level is preserved untouched.
  function heroSkillsActive(hero) {
    return !!hero;
  }

  function heroSkillBonuses(hero) {
    var out = emptyBonuses();
    if (!heroSkillsActive(hero)) return out;
    var cat = lookupCatalog(hero);
    var skills = (hero.skills && hero.skills.length) ? hero.skills : (cat ? cat.skills : []);
    var gi = gradeIndex(hero);
    skills.forEach(function (sk) {
      var pct;
      if (sk.pct != null) pct = num(sk.pct);
      else if (sk.values) pct = num(sk.values[gi]);
      else if (sk.table && SKILL_TABLES[sk.table]) pct = num(SKILL_TABLES[sk.table][gi]);
      else pct = 0;
      if (!pct) return;
      var label = sk.stat || sk.label;
      var parsed = parseCombatLabel(label);
      if (!parsed) {
        out.ignored.push({ stat: label, pct: pct });
        return;
      }
      if (parsed.scope === 'army') out.army[parsed.stat] += pct;
      else out.typed[parsed.scope][parsed.stat] += pct;
    });
    return out;
  }

  function heroArmamentBonuses(hero) {
    if (!hero || !hero.armament) return emptyBonuses();
    var arm = normalizeArmament(hero.armament);
    if (!arm) return emptyBonuses();
    return bonusesFromTotals(arm.totals || totalsFromLines(arm.lines));
  }

  function heroArmamentRaw(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.armament) return raw.armament;
    if (raw.armaments) return raw.armaments;
    return null;
  }

  function normalizeHero(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var id = catalogId(raw) || normalizeKey(raw.name) || ('hero_' + Math.random().toString(36).slice(2, 8));
    var cat = HERO_CATALOG[id];
    var grade = parseGradeNumber(raw.grade);
    if (grade == null) grade = parseGradeNumber(raw.gradeName);
    var gradeUnknown = !!(raw.gradeUnknown || (grade == null && raw.grade != null && num(raw.grade) === 0));
    var hero = {
      id: id,
      name: raw.name ? String(raw.name) : (cat ? cat.name : id),
      type: raw.type || (cat ? cat.type : ''),
      grade: gradeUnknown ? 0 : (grade != null ? grade : 5),
      gradeUnknown: gradeUnknown,
      level: raw.level != null ? Math.max(0, Math.round(num(raw.level))) : 60
    };
    var armRaw = heroArmamentRaw(raw);
    if (armRaw) hero.armament = normalizeArmament(armRaw);
    if (raw.skills) hero.skills = clone(raw.skills);
    return hero;
  }

  function lineupHeroes(roster, lineupIds) {
    var byId = {};
    (roster || []).forEach(function (h) { if (h && h.id) byId[h.id] = h; });
    var out = [];
    (lineupIds || []).forEach(function (id) {
      if (id && byId[id]) out.push(byId[id]);
    });
    return out.slice(0, LINEUP_SIZE);
  }

  function lineupBonuses(heroes, opts) {
    opts = opts || {};
    var includeSkills = opts.includeHeroSkills !== false && !opts.boostInfoIncludesHeroSkills;
    var out = emptyBonuses();
    (heroes || []).forEach(function (hero) {
      if (!hero) return;
      if (includeSkills) addBonuses(out, heroSkillBonuses(hero));
      addBonuses(out, heroArmamentBonuses(hero));
    });
    return out;
  }

  function applyLineupToStats(stats, heroes, opts) {
    var bonuses = lineupBonuses(heroes, opts);
    return { stats: applyBonusesToStats(stats, bonuses), bonuses: bonuses };
  }

  // BattleSimDll applies IGG hero battle-skill bonuses itself. Send Boost Info
  // plus the selected lineup heroes' Armament totals only.
  function attackerStatsForBattleSim(stats, heroes) {
    if (!heroes || !heroes.length) return normalizeStats(stats);
    return applyLineupToStats(stats, heroes, { includeHeroSkills: false, boostInfoIncludesHeroSkills: false }).stats;
  }

  // ---------- Scout profile import ----------
  function decodeBase64Url(input) {
    var s = String(input || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    if (typeof Buffer !== 'undefined') return Buffer.from(s, 'base64').toString('utf8');
    var bin = atob(s);
    try { return decodeURIComponent(escape(bin)); } catch (e) { return bin; }
  }

  function encodeBase64Url(text) {
    var b64;
    if (typeof Buffer !== 'undefined') b64 = Buffer.from(String(text), 'utf8').toString('base64');
    else b64 = btoa(unescape(encodeURIComponent(String(text))));
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function extractProfilePayload(input) {
    if (input == null) throw new Error('Empty profile');
    if (typeof input === 'object') return input;
    var s = String(input).trim();
    if (!s) throw new Error('Empty profile');
    var hashIdx = s.indexOf('#profile=');
    if (hashIdx >= 0) s = s.slice(hashIdx + 9);
    else if (s.indexOf('profile=') === 0) s = s.slice(8);
    s = s.split('&')[0].split('#')[0];
    if (s.charAt(0) === '{' || s.charAt(0) === '[') return JSON.parse(s);
    return JSON.parse(decodeBase64Url(s));
  }

  function unwrapProfile(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
    if (Array.isArray(raw.heroes) || raw.stats) return raw;
    if (raw.profile && typeof raw.profile === 'object') return unwrapProfile(raw.profile);
    if (raw.data && typeof raw.data === 'object' && (Array.isArray(raw.data.heroes) || raw.data.stats || raw.data.profile)) {
      return unwrapProfile(raw.data);
    }
    return raw;
  }

  function parseProfile(input) {
    var raw = unwrapProfile(extractProfilePayload(input));
    if (!raw || typeof raw !== 'object') throw new Error('Profile JSON must be an object');
    var heroes = Array.isArray(raw.heroes) ? raw.heroes.map(normalizeHero).filter(Boolean) : [];
    var stats = raw.stats ? parseBoostInfoStats(raw.stats) : null;
    return {
      version: raw.version != null ? raw.version : 1,
      stats: stats,
      heroes: heroes,
      raw: raw
    };
  }

  function parseProfileHash(hash) {
    var h = String(hash || '');
    var m = h.match(/[#&?]profile=([^&]+)/);
    if (!m) return null;
    return parseProfile(decodeURIComponent(m[1]));
  }

  function profileToHash(profile) {
    return '#profile=' + encodeBase64Url(JSON.stringify(profile));
  }

  // ---------- battle integration ----------
  function engine() {
    if (root.OnlyLordsEngine) return root.OnlyLordsEngine;
    if (typeof require === 'function') {
      try { return require('./battle-engine.js'); } catch (e) { return null; }
    }
    return null;
  }

  function simulateWithLineup(input, heroes, opts) {
    var E = engine();
    if (!E) throw new Error('battle-engine.js is required');
    var src = input || {};
    var attIn = src.attacker || {};
    var applied = applyLineupToStats(attIn.stats, heroes, opts);
    var simIn = {
      attacker: { troops: attIn.troops, formation: attIn.formation, stats: applied.stats },
      defender: src.defender,
      params: src.params
    };
    var result = E.simulate(simIn);
    result.lineupBonuses = applied.bonuses;
    result.effectiveAttacker = effectiveFromStats(applied.stats);
    return result;
  }

  var WONDER_EXCLUDED_IDS = { don_guapo: true };

  function activeTroopTypes(troops) {
    var counts = { inf: 0, rng: 0, cav: 0, siege: 0 };
    var total = 0;
    if (troops && typeof troops === 'object') {
      TYPES.forEach(function (ty) {
        var row = troops[ty];
        var sum = 0;
        if (row && typeof row === 'object') {
          Object.keys(row).forEach(function (tier) { sum += Math.max(0, num(row[tier])); });
        }
        counts[ty] = sum;
        total += sum;
      });
    }
    var shares = { inf: 0, rng: 0, cav: 0, siege: 0 };
    var active = { inf: false, rng: false, cav: false, siege: false };
    var minShare = 0.01;
    TYPES.forEach(function (ty) {
      shares[ty] = total > 0 ? counts[ty] / total : 0;
    });
    var anyMeaningful = TYPES.some(function (ty) { return shares[ty] >= minShare; });
    TYPES.forEach(function (ty) {
      // Cav-blast presets keep 5 T1 Inf/Rng buffers. Those tokens must not make
      // off-type heroes such as Tracker look realistic on a Cavalry rally.
      active[ty] = anyMeaningful ? shares[ty] >= minShare : counts[ty] > 0;
    });
    return { counts: counts, total: total, shares: shares, active: active };
  }

  function heroRealisticCheck(hero, opts) {
    opts = opts || {};
    if (!hero) return { realistic: false, hardExcluded: true, reason: 'missing hero' };
    var mode = opts.mode || 'campo';
    if (mode === 'wonder' && WONDER_EXCLUDED_IDS[hero.id]) {
      return { realistic: false, hardExcluded: true, reason: 'excluded in wonder fights' };
    }
    var cat = lookupCatalog(hero);
    var hasExplicitSkills = Array.isArray(hero.skills);
    if (!cat && !hasExplicitSkills) {
      return { realistic: true, hardExcluded: false, reason: '' };
    }
    var rawSkills = hasExplicitSkills ? hero.skills : (cat ? cat.skills : []);
    var combatSkills = [];
    (rawSkills || []).forEach(function (sk) {
      var parsed = parseCombatLabel(sk && (sk.stat || sk.label));
      if (parsed) combatSkills.push(parsed);
    });
    if (!combatSkills.length) {
      return { realistic: false, hardExcluded: false, reason: 'no deployed rally combat skills' };
    }
    var hasArmy = combatSkills.some(function (s) { return s.scope === 'army'; });
    var nonSiege = combatSkills.filter(function (s) { return s.scope !== 'siege'; });
    var troopInfo = activeTroopTypes(opts.attackerTroops);
    if (!nonSiege.length && (!troopInfo.total || !troopInfo.active.siege)) {
      return { realistic: false, hardExcluded: false, reason: 'siege-only skills' };
    }
    if (!hasArmy && combatSkills.length < 2) {
      return { realistic: false, hardExcluded: false, reason: 'single typed combat skill only' };
    }
    if (troopInfo.total > 0 && !hasArmy) {
      var matchesTroops = combatSkills.some(function (s) { return !!troopInfo.active[s.scope]; });
      if (!matchesTroops) {
        return { realistic: false, hardExcluded: false, reason: 'off-type skills for attacking troops' };
      }
    }
    return { realistic: true, hardExcluded: false, reason: '' };
  }

  function isRealisticRallyHero(hero, opts) {
    return heroRealisticCheck(hero, opts).realistic;
  }

  function filterRealisticRoster(heroes, opts) {
    opts = opts || {};
    var list = (heroes || []).filter(Boolean);
    var nonHard = list.filter(function (h) {
      if (opts.allowWonderExcluded) return true;
      return !heroRealisticCheck(h, opts).hardExcluded;
    });
    if (opts.realistic === false) return nonHard;
    var realistic = nonHard.filter(function (h) { return heroRealisticCheck(h, opts).realistic; });
    var needed = Math.min(LINEUP_SIZE, nonHard.length);
    return realistic.length >= needed ? realistic : nonHard;
  }

  function heroContributionScore(hero, opts) {
    var b = emptyBonuses();
    if (!(opts && (opts.includeHeroSkills === false || opts.boostInfoIncludesHeroSkills))) addBonuses(b, heroSkillBonuses(hero));
    addBonuses(b, heroArmamentBonuses(hero));
    var troopInfo = activeTroopTypes(opts && opts.attackerTroops);
    if (troopInfo.total > 0) {
      var score = b.army.atk * 4 + b.army.def * 2 + b.army.hp * 2;
      TYPES.forEach(function (ty) {
        var share = troopInfo.shares[ty];
        if (!share) return;
        score += share * (b.typed[ty].atk * 4 + b.typed[ty].hp * 1.6 + b.typed[ty].def * 1.4);
      });
      return score;
    }
    return b.army.atk * 4 + b.army.def * 2 + b.army.hp * 2 +
      b.typed.cav.atk * 3 + b.typed.inf.atk * 2 + b.typed.rng.atk * 2 + b.typed.siege.atk +
      b.typed.cav.hp + b.typed.cav.def + b.typed.inf.hp + b.typed.rng.hp;
  }

  function combinations(ids, k) {
    var out = [];
    function rec(start, acc) {
      if (acc.length === k) { out.push(acc.slice()); return; }
      for (var i = start; i < ids.length; i++) {
        acc.push(ids[i]);
        rec(i + 1, acc);
        acc.pop();
      }
    }
    rec(0, []);
    return out;
  }

  function lineupResultScore(result, shares) {
    var win = result.winner === 'attacker' ? 1 : 0;
    var tieAtk = 0;
    if (result.effectiveAttacker) {
      if (shares && (shares.inf || shares.rng || shares.cav || shares.siege)) {
        tieAtk = (shares.inf || 0) * (result.effectiveAttacker.inf ? result.effectiveAttacker.inf.atk : 0) +
          (shares.rng || 0) * (result.effectiveAttacker.rng ? result.effectiveAttacker.rng.atk : 0) +
          (shares.cav || 0) * (result.effectiveAttacker.cav ? result.effectiveAttacker.cav.atk : 0) +
          (shares.siege || 0) * (result.effectiveAttacker.siege ? result.effectiveAttacker.siege.atk : 0);
      } else if (result.effectiveAttacker.cav) {
        tieAtk = result.effectiveAttacker.cav.atk;
      }
    }
    return win * 1e12 + result.defender.losses.total * 1e3 - result.attacker.losses.total + (tieAtk * 1e-4);
  }

  /**
   * Rank candidate 5-hero lineups using the local Legacy JS engine (offline pre-screen).
   * Filters to realistic rally heroes by default (and hard-excludes Don Guapo in wonder mode).
   */
  function suggestLineups(roster, input, opts) {
    opts = opts || {};
    var mode = opts.mode || 'campo';
    var filterOpts = {
      mode: mode,
      attackerTroops: opts.attackerTroops || (input && input.attacker && input.attacker.troops),
      realistic: opts.realistic !== false,
      allowWonderExcluded: !!opts.allowWonderExcluded,
      includeHeroSkills: opts.includeHeroSkills,
      boostInfoIncludesHeroSkills: opts.boostInfoIncludesHeroSkills
    };
    var normalized = (roster || []).map(normalizeHero).filter(Boolean);
    var heroes = filterRealisticRoster(normalized, filterOpts);
    var k = Math.min(LINEUP_SIZE, heroes.length);
    if (!k) return [];
    var byId = {};
    heroes.forEach(function (h) { byId[h.id] = h; });
    var ids = heroes.map(function (h) { return h.id; });
    var pool = ids;
    var exhaustiveLimit = opts.exhaustiveLimit || 12;
    if (ids.length > exhaustiveLimit) {
      pool = heroes.slice().sort(function (a, b) { return heroContributionScore(b, filterOpts) - heroContributionScore(a, filterOpts); }).slice(0, exhaustiveLimit).map(function (h) { return h.id; });
    }
    var E = engine();
    if (!E) throw new Error('battle-engine.js is required');
    var includeSkills = opts.includeHeroSkills !== false && !opts.boostInfoIncludesHeroSkills;
    var bonusById = {};
    pool.forEach(function (id) {
      var b = emptyBonuses();
      var hero = byId[id];
      if (includeSkills) addBonuses(b, heroSkillBonuses(hero));
      addBonuses(b, heroArmamentBonuses(hero));
      bonusById[id] = b;
    });
    var src = input || {};
    var attIn = src.attacker || {};
    var baseStats = normalizeStats(attIn.stats);
    var hasTroop = activeTroopTypes(attIn.troops).counts;
    var simCache = Object.create(null);
    var combos = combinations(pool, Math.min(k, pool.length));
    var bA = baseStats.army, bI = baseStats.typed.inf, bR = baseStats.typed.rng, bC = baseStats.typed.cav, bS = baseStats.typed.siege;
    var ranked = combos.map(function (combo) {
      var selected = new Array(combo.length);
      var aa = 0, ad = 0, ah = 0;
      var ia = 0, id_ = 0, ih = 0;
      var ra = 0, rd = 0, rh = 0;
      var ca = 0, cd = 0, ch = 0;
      var sa = 0, sd = 0, sh = 0;
      for (var i = 0; i < combo.length; i++) {
        var cid = combo[i];
        selected[i] = byId[cid];
        var hb = bonusById[cid];
        aa += hb.army.atk; ad += hb.army.def; ah += hb.army.hp;
        ia += hb.typed.inf.atk; id_ += hb.typed.inf.def; ih += hb.typed.inf.hp;
        ra += hb.typed.rng.atk; rd += hb.typed.rng.def; rh += hb.typed.rng.hp;
        ca += hb.typed.cav.atk; cd += hb.typed.cav.def; ch += hb.typed.cav.hp;
        sa += hb.typed.siege.atk; sd += hb.typed.siege.def; sh += hb.typed.siege.hp;
      }
      var bonuses = {
        army: { atk: aa, def: ad, hp: ah },
        typed: {
          inf: { atk: ia, def: id_, hp: ih },
          rng: { atk: ra, def: rd, hp: rh },
          cav: { atk: ca, def: cd, hp: ch },
          siege: { atk: sa, def: sd, hp: sh }
        },
        ignored: []
      };
      var tAa = bA.atk + aa, tAd = bA.def + ad, tAh = bA.hp + ah;
      var effInf = { atk: tAa + bI.atk + ia, def: tAd + bI.def + id_, hp: tAh + bI.hp + ih };
      var effRng = { atk: tAa + bR.atk + ra, def: tAd + bR.def + rd, hp: tAh + bR.hp + rh };
      var effCav = { atk: tAa + bC.atk + ca, def: tAd + bC.def + cd, hp: tAh + bC.hp + ch };
      var effSiege = { atk: tAa + bS.atk + sa, def: tAd + bS.def + sd, hp: tAh + bS.hp + sh };
      var eff = { inf: effInf, rng: effRng, cav: effCav, siege: effSiege };
      var key = (hasTroop.inf ? effInf.atk + ',' + effInf.def + ',' + effInf.hp : '') + '|' +
        (hasTroop.rng ? effRng.atk + ',' + effRng.def + ',' + effRng.hp : '') + '|' +
        (hasTroop.cav ? effCav.atk + ',' + effCav.def + ',' + effCav.hp : '') + '|' +
        (hasTroop.siege ? effSiege.atk + ',' + effSiege.def + ',' + effSiege.hp : '');
      var baseRes = simCache[key];
      if (!baseRes) {
        var appliedStats = {
          army: { atk: tAa, def: tAd, hp: tAh },
          typed: {
            inf: { atk: bI.atk + ia, def: bI.def + id_, hp: bI.hp + ih },
            rng: { atk: bR.atk + ra, def: bR.def + rd, hp: bR.hp + rh },
            cav: { atk: bC.atk + ca, def: bC.def + cd, hp: bC.hp + ch },
            siege: { atk: bS.atk + sa, def: bS.def + sd, hp: bS.hp + sh }
          }
        };
        baseRes = E.simulate({
          attacker: { troops: attIn.troops, formation: attIn.formation, stats: appliedStats },
          defender: src.defender,
          params: src.params
        });
        simCache[key] = baseRes;
      }
      var result = Object.assign({}, baseRes, { lineupBonuses: bonuses, effectiveAttacker: eff });
      return {
        ids: combo,
        heroes: selected,
        names: selected.map(function (h) { return h.name; }),
        result: result,
        score: lineupResultScore(result),
        effectiveCavAtk: eff.cav.atk,
        defenderLosses: result.defender.losses.total,
        attackerLosses: result.attacker.losses.total,
        verdict: result.verdict,
        engine: 'Legacy JS',
        mode: mode,
        hasGradeUnknown: selected.some(function (h) { return !!h.gradeUnknown; })
      };
    });
    ranked.sort(function (a, b) { return b.score - a.score; });
    return ranked;
  }

  /**
   * Rank top realistic 5-hero candidates directly through IGG BattleSimDll.
   * Uses suggestLineups() as a realistic candidate generator, then evaluates the top N
   * candidates against BattleSimDll with Armaments baked into attacker stats only.
   */
  async function rankLineupsWithBattleSim(roster, input, simClient, simOpts, heroOpts) {
    if (!simClient || typeof simClient.simulateRemote !== 'function') {
      throw new Error('BattleSimDll client is required');
    }
    simOpts = simOpts || {};
    heroOpts = heroOpts || {};
    var mode = simOpts.mode || heroOpts.mode || 'campo';
    var preOpts = clone(heroOpts);
    preOpts.mode = mode;
    // Always include hero skills during offline pre-screening so turning off passive skill
    // double-counting does not collapse all zero-armament combos to equal scores before DLL eval.
    preOpts.includeHeroSkills = true;
    preOpts.boostInfoIncludesHeroSkills = false;
    var troopShares = activeTroopTypes(heroOpts.attackerTroops || (input && input.attacker && input.attacker.troops)).shares;
    var candidates = suggestLineups(roster, input, preOpts);
    // The offline Legacy JS pre-screen orders candidates differently from BattleSimDll: with 15 candidates
    // the DLL-best lineup was missed (e.g. pre-screen position 66 of 126 on a 424 Wonder test).
    // Evaluate up to 80 pre-screened candidates by default (~4 s locally) unless the caller sets a limit.
    var maxCandidates = Math.max(1, Math.min(candidates.length, heroOpts.maxDllCandidates || 80));
    var toEval = candidates.slice(0, maxCandidates);
    if (!toEval.length) return { engine: 'BattleSimDll', mode: mode, evaluatedCount: 0, ranked: [] };

    var baseStats = normalizeStats(input && input.attacker && input.attacker.stats);
    var concurrency = Math.max(1, Math.min(6, heroOpts.concurrency || 5));
    var results = new Array(toEval.length);
    var cursor = 0;

    async function worker() {
      while (cursor < toEval.length) {
        var idx = cursor++;
        var cand = toEval[idx];
        var attStats = attackerStatsForBattleSim(baseStats, cand.heroes);
        var eff = effectiveFromStats(attStats);
        var simInput = clone(input || {});
        simInput.attacker = simInput.attacker || {};
        simInput.attacker.stats = attStats;
        var callOpts = clone(simOpts);
        callOpts.mode = mode;
        callOpts.attacker = callOpts.attacker || {};
        callOpts.attacker.heroes = cand.heroes.map(function (h) {
          return { slug: h.id, name: h.name, grade: battleSimGrade(h) };
        });
        var res = await simClient.simulateRemote(simInput, callOpts);
        var r = res.result;
        r.effectiveAttacker = eff;
        results[idx] = {
          ids: cand.ids.slice(),
          heroes: cand.heroes,
          names: cand.names.slice(),
          result: r,
          score: lineupResultScore(r, troopShares),
          effectiveCavAtk: eff.cav ? eff.cav.atk : 0,
          defenderLosses: r.defender.losses.total,
          attackerLosses: r.attacker.losses.total,
          verdict: r.verdict,
          engine: 'BattleSimDll',
          mode: r.mode || mode,
          seed: r.seed,
          hasGradeUnknown: cand.hasGradeUnknown
        };
      }
    }

    var workers = [];
    for (var w = 0; w < Math.min(concurrency, toEval.length); w++) workers.push(worker());
    await Promise.all(workers);

    results.sort(function (a, b) { return b.score - a.score; });
    return {
      engine: 'BattleSimDll',
      mode: mode,
      evaluatedCount: results.length,
      ranked: results
    };
  }


  function hasBoostStats(stats) {
    if (!stats || typeof stats !== 'object') return false;
    var s = normalizeStats(stats);
    if (num(s.army.atk) > 0 || num(s.army.def) > 0 || num(s.army.hp) > 0) return true;
    var keys = ['inf', 'rng', 'cav', 'siege'];
    for (var i = 0; i < keys.length; i++) {
      var t = s.typed[keys[i]];
      if (t && (num(t.atk) > 0 || num(t.def) > 0 || num(t.hp) > 0)) return true;
    }
    return false;
  }

  function rallyCombatTotal(bonuses) {
    if (!bonuses) return 0;
    var sum = num(bonuses.army && bonuses.army.atk) + num(bonuses.army && bonuses.army.def) + num(bonuses.army && bonuses.army.hp);
    ['inf', 'rng', 'cav'].forEach(function (ty) {
      var t = bonuses.typed && bonuses.typed[ty];
      if (t) sum += num(t.atk) + num(t.def) + num(t.hp);
    });
    return roundStat(sum);
  }

  function formatBonusSummary(bonuses) {
    if (!bonuses) return '';
    var parts = [];
    function push(label, val) {
      var n = roundStat(val);
      if (n > 0) parts.push(label + ' +' + roundPct(n) + '%');
    }
    if (bonuses.army) {
      push('Army ATK', bonuses.army.atk);
      push('Army DEF', bonuses.army.def);
      push('Army HP', bonuses.army.hp);
    }
    var labels = { inf: 'Inf', rng: 'Rng', cav: 'Cav', siege: 'Siege' };
    ['inf', 'rng', 'cav', 'siege'].forEach(function (ty) {
      var t = bonuses.typed && bonuses.typed[ty];
      if (!t) return;
      push(labels[ty] + ' ATK', t.atk);
      push(labels[ty] + ' DEF', t.def);
      push(labels[ty] + ' HP', t.hp);
    });
    return parts.join(' · ');
  }

  function heroArmamentStatus(hero) {
    if (!hero || !hero.armament) {
      return { state: 'missing', combatTotal: 0, summary: '', bonuses: emptyBonuses(), ignoredCount: 0 };
    }
    var b = heroArmamentBonuses(hero);
    var total = rallyCombatTotal(b);
    var summary = formatBonusSummary(b);
    var ignoredCount = (b.ignored || []).length;
    return {
      state: total > 0 ? 'combat' : 'non_combat',
      combatTotal: total,
      summary: summary,
      bonuses: b,
      ignoredCount: ignoredCount
    };
  }

  function inspectProfile(profile) {
    var heroes = (profile && Array.isArray(profile.heroes)) ? profile.heroes : [];
    var withArmamentCount = 0;
    var withCombatArmamentCount = 0;
    var nonCombatOnlyHeroes = [];
    var missingArmamentHeroes = [];
    var gradeZeroHeroes = [];
    var levelZeroCount = 0;
    heroes.forEach(function (h) {
      if (!h) return;
      if (h.gradeUnknown || num(h.grade) === 0) gradeZeroHeroes.push(h.name || h.id);
      if (num(h.level) === 0) levelZeroCount++;
      var st = heroArmamentStatus(h);
      if (st.state === 'missing') {
        missingArmamentHeroes.push(h.name || h.id);
      } else {
        withArmamentCount++;
        if (st.state === 'combat') withCombatArmamentCount++;
        else nonCombatOnlyHeroes.push(h.name || h.id);
      }
    });
    return {
      heroCount: heroes.length,
      withArmamentCount: withArmamentCount,
      withCombatArmamentCount: withCombatArmamentCount,
      nonCombatOnlyHeroes: nonCombatOnlyHeroes,
      missingArmamentHeroes: missingArmamentHeroes,
      gradeZeroHeroes: gradeZeroHeroes,
      levelZeroCount: levelZeroCount,
      hasBoostStats: hasBoostStats(profile && profile.stats)
    };
  }

  function selectDefaultLineup(roster, existingLineup, opts) {
    var list = Array.isArray(roster) ? roster : [];
    var ids = list.map(function (h) { return h.id; });
    var next = [];
    (existingLineup || []).forEach(function (id) {
      if (id && ids.indexOf(id) >= 0 && next.indexOf(id) < 0) next.push(id);
    });
    var ranked = list.map(function (h, idx) {
      var st = heroArmamentStatus(h);
      var realistic = isRealisticRallyHero(h, opts) ? 1 : 0;
      return { id: h.id, realistic: realistic, rank: st.state === 'combat' ? 2 : st.state === 'non_combat' ? 1 : 0, combatTotal: st.combatTotal, idx: idx };
    });
    ranked.sort(function (a, b) {
      if (b.rank !== a.rank) return b.rank - a.rank;
      if (b.realistic !== a.realistic) return b.realistic - a.realistic;
      if (b.combatTotal !== a.combatTotal) return b.combatTotal - a.combatTotal;
      return a.idx - b.idx;
    });
    ranked.forEach(function (r) {
      if (next.length < LINEUP_SIZE && next.indexOf(r.id) < 0) next.push(r.id);
    });
    while (next.length < LINEUP_SIZE) next.push('');
    return next.slice(0, LINEUP_SIZE);
  }

  function defaultRallyState() {
    return {
      roster: [],
      lineup: ['', '', '', '', ''],
      includeHeroSkills: true,
      boostInfoIncludesHeroSkills: false,
      editingHeroId: '',
      importedAt: '',
      source: '',
      statsSkippedZero: false
    };
  }

  var api = {
    LINEUP_SIZE: LINEUP_SIZE,
    GRADE_NAMES: GRADE_NAMES,
    HERO_CATALOG: HERO_CATALOG,
    SCOUT_HERO_IDS: SCOUT_HERO_IDS,
    ID_ALIASES: ID_ALIASES,
    SKILL_TABLES: SKILL_TABLES,
    emptyBonuses: emptyBonuses,
    normalizeStats: normalizeStats,
    parseCombatLabel: parseCombatLabel,
    isCombatLabel: isCombatLabel,
    canonicalCombatLabel: canonicalCombatLabel,
    totalsFromLines: totalsFromLines,
    bonusesFromTotals: bonusesFromTotals,
    normalizeArmament: normalizeArmament,
    summarizeArmament: summarizeArmament,
    twoTenCavAtkArmament: twoTenCavAtkArmament,
    parseBoostInfoStats: parseBoostInfoStats,
    normalizeHero: normalizeHero,
    lookupCatalog: lookupCatalog,
    battleSimGrade: battleSimGrade,
    heroSkillsActive: heroSkillsActive,
    heroSkillBonuses: heroSkillBonuses,
    heroArmamentBonuses: heroArmamentBonuses,
    WONDER_EXCLUDED_IDS: WONDER_EXCLUDED_IDS,
    heroRealisticCheck: heroRealisticCheck,
    isRealisticRallyHero: isRealisticRallyHero,
    filterRealisticRoster: filterRealisticRoster,
    lineupHeroes: lineupHeroes,
    lineupBonuses: lineupBonuses,
    applyBonusesToStats: applyBonusesToStats,
    applyLineupToStats: applyLineupToStats,
    attackerStatsForBattleSim: attackerStatsForBattleSim,
    effectiveFromStats: effectiveFromStats,
    decodeBase64Url: decodeBase64Url,
    encodeBase64Url: encodeBase64Url,
    parseProfile: parseProfile,
    parseProfileHash: parseProfileHash,
    profileToHash: profileToHash,
    simulateWithLineup: simulateWithLineup,
    suggestLineups: suggestLineups,
    rankLineupsWithBattleSim: rankLineupsWithBattleSim,
    defaultRallyState: defaultRallyState,
    heroContributionScore: heroContributionScore,
    hasBoostStats: hasBoostStats,
    rallyCombatTotal: rallyCombatTotal,
    formatBonusSummary: formatBonusSummary,
    heroArmamentStatus: heroArmamentStatus,
    inspectProfile: inspectProfile,
    selectDefaultLineup: selectDefaultLineup
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OnlyLordsHeroes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
