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

  var ID_ALIASES = { the_big_guy: 'big_guy' };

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

  function heroSkillsActive(hero) {
    if (!hero) return false;
    if (hero.level != null && num(hero.level) <= 0) return false;
    return true;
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
    var hero = {
      id: id,
      name: raw.name ? String(raw.name) : (cat ? cat.name : id),
      type: raw.type || (cat ? cat.type : ''),
      grade: grade != null ? grade : 5,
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
    var copy = clone(input || {});
    copy.attacker = copy.attacker || {};
    var applied = applyLineupToStats(copy.attacker.stats, heroes, opts);
    copy.attacker.stats = applied.stats;
    var result = E.simulate(copy);
    result.lineupBonuses = applied.bonuses;
    result.effectiveAttacker = effectiveFromStats(applied.stats);
    return result;
  }

  function heroContributionScore(hero, opts) {
    var b = emptyBonuses();
    if (!(opts && (opts.includeHeroSkills === false || opts.boostInfoIncludesHeroSkills))) addBonuses(b, heroSkillBonuses(hero));
    addBonuses(b, heroArmamentBonuses(hero));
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

  function lineupResultScore(result) {
    var win = result.winner === 'attacker' ? 1 : 0;
    return win * 1e12 + result.defender.losses.total * 1e3 - result.attacker.losses.total + (result.effectiveAttacker && result.effectiveAttacker.cav ? result.effectiveAttacker.cav.atk : 0);
  }

  /**
   * Rank candidate 5-hero lineups.
   * Small rosters: exhaustive battle-engine search.
   * Larger rosters: keep the top heroes by combat contribution, then exhaust those.
   */
  function suggestLineups(roster, input, opts) {
    opts = opts || {};
    var heroes = (roster || []).map(normalizeHero).filter(Boolean);
    var k = Math.min(LINEUP_SIZE, heroes.length);
    if (!k) return [];
    var byId = {};
    heroes.forEach(function (h) { byId[h.id] = h; });
    var ids = heroes.map(function (h) { return h.id; });
    var pool = ids;
    var exhaustiveLimit = opts.exhaustiveLimit || 12;
    if (ids.length > exhaustiveLimit) {
      pool = heroes.slice().sort(function (a, b) { return heroContributionScore(b, opts) - heroContributionScore(a, opts); }).slice(0, exhaustiveLimit).map(function (h) { return h.id; });
    }
    var combos = combinations(pool, Math.min(k, pool.length));
    var ranked = combos.map(function (combo) {
      var selected = combo.map(function (id) { return byId[id]; });
      var result = simulateWithLineup(input, selected, opts);
      return {
        ids: combo,
        heroes: selected,
        names: selected.map(function (h) { return h.name; }),
        result: result,
        score: lineupResultScore(result),
        effectiveCavAtk: result.effectiveAttacker.cav.atk,
        defenderLosses: result.defender.losses.total,
        attackerLosses: result.attacker.losses.total,
        verdict: result.verdict
      };
    });
    ranked.sort(function (a, b) { return b.score - a.score; });
    return ranked;
  }

  function defaultRallyState() {
    return {
      roster: [],
      lineup: ['', '', '', '', ''],
      includeHeroSkills: true,
      boostInfoIncludesHeroSkills: false,
      editingHeroId: '',
      importedAt: '',
      source: ''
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
    heroSkillBonuses: heroSkillBonuses,
    heroArmamentBonuses: heroArmamentBonuses,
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
    defaultRallyState: defaultRallyState,
    heroContributionScore: heroContributionScore
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OnlyLordsHeroes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
