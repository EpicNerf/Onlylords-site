/*!
 * OnlyLords — lords-sim-client.js
 * Client adapter for the live BattleSimDll.dll combat engine hosted on Fly.io
 * (IGG BattleSimDll).
 *
 * Works as a browser classic <script> (window.OnlyLordsSimClient) and as a CommonJS module.
 */
(function (root) {
  'use strict';

  var DEFAULT_ENDPOINT = 'https://onlylords-sim-engine.fly.dev';
  var DEFAULT_CASTLE_WALL_HP = 240000;
  var MAX_TROOPS_PER_CELL = 20000000;
  var TYPES = ['inf', 'rng', 'cav', 'siege'];
  var TIERS = [5, 4, 3, 2, 1];
  var COUNTERS = { inf: ['rng', 'siege'], rng: ['cav', 'siege'], cav: ['inf', 'siege'], siege: [] };
  // Verified against live BattleSimDll (ArmyCoordinate.bin) for 1st and 2nd engagement layers:
  // Phalanxes engage Inf->Cav->Rng / Rng->Inf->Cav / Cav->Rng->Inf; Wedges engage Inf->Rng->Cav / Rng->Cav->Inf / Cav->Inf->Rng.
  var FORM_LAYERS = {
    inf_phalanx: [['inf'], ['cav'], ['rng'], ['siege']],
    rng_phalanx: [['rng'], ['inf'], ['cav'], ['siege']],
    cav_phalanx: [['cav'], ['rng'], ['inf'], ['siege']],
    inf_wedge: [['inf'], ['rng'], ['cav'], ['siege']],
    rng_wedge: [['rng'], ['cav'], ['inf'], ['siege']],
    cav_wedge: [['cav'], ['inf'], ['rng'], ['siege']]
  };

  // Canonical 39 IGG familiars (matching bonos.C["familiares"]) + common player aliases
  var CANONICAL_FAMILIARS = [
    'Aquiris', 'Beastmaster', 'Blackwing', 'Bon Appeti', 'Bonehead', 'Bouldur',
    'Engineer', 'Evil Weevil', 'Frostwing', 'Gargantua', 'Gemming Gremlin', 'Gnome',
    'Goblin', 'Gryphon', 'Harpy', 'Hell Drider', 'Hoarder', 'Huey Hops', 'Jade Wyrm',
    'Jaziek', 'Krabby', 'Magmalord', 'Magus', 'Mega Maggot', 'Mole Shaman', 'Noceros',
    'Oakroot', 'Pyris', 'Queen Bee', 'Saberfang', 'Snow Beast', 'Sorcerer', 'Strix',
    'Tempestite', 'Terraspike', 'Territe', 'Totempest', 'Trickstar', 'Yeti'
  ];
  var FAMILIAR_ALIASES = {
    bonappetit: 'Bon Appeti',
    appeti: 'Bon Appeti',
    appetit: 'Bon Appeti',
    weevil: 'Evil Weevil',
    helldrider: 'Hell Drider',
    drider: 'Hell Drider',
    garg: 'Gargantua',
    bw: 'Blackwing',
    blackwings: 'Blackwing',
    fw: 'Frostwing',
    frostwings: 'Frostwing',
    jw: 'Jade Wyrm',
    jade: 'Jade Wyrm',
    trickster: 'Trickstar',
    gremlin: 'Gemming Gremlin',
    maggot: 'Mega Maggot',
    snowbeast: 'Snow Beast',
    queenbee: 'Queen Bee',
    huey: 'Huey Hops',
    saber: 'Saberfang',
    gryph: 'Gryphon',
    tempest: 'Tempestite',
    totem: 'Totempest'
  };

  // Canonical 59 IGG heroes (matching bonos.C["heroes"]) + common player aliases
  var CANONICAL_HEROES = [
    'Barbarian', 'Berserker', 'Black Crow', "Bombin' Goblin", 'Boommeister', 'Chaos Dragon',
    'Child of Light', 'Chronicler', 'Cursed Hunter', 'Dark Follower', 'Dark Magister',
    'Death Archer', 'Death Knight', 'Demon Slayer', 'Don Guapo', 'Dream Witch',
    'Elementalist', 'Ethereal Guide', 'Femme Fatale', 'Flower Maiden', 'Grim Wolf',
    'Grove Guardian', 'Holy Sword', 'Incinerator', 'Lightweaver', 'Lore Weaver',
    'Magmaroid', 'Mastercook', 'Necroduke', 'Night Raven', 'Oath Keeper', 'Oracle',
    'Pegasus', 'Petite Devil', 'Prima Donna', 'Prince of Thieves', 'Rose Knight',
    'Sage of Storms', 'Sand Sage', 'Scarlet Bolt', 'Sea Squire', 'Shade', 'Shape Shifter',
    'Shield Maiden', 'Snail Princess', 'Snow Queen', 'Songstress of the Sea', 'Soul Forger',
    'Steambot', 'Stellina Unicorno™', 'Storm Fox', 'The Big Guy', 'Tracker', 'Trickster',
    'Twilight Priestess', 'Vengeful Centaur', 'Wandering Alchemist', 'Watcher',
    'Wave Crasher', 'Witch Doll'
  ];
  var HERO_ALIASES = {
    bigguy: 'The Big Guy',
    thebigguy: 'The Big Guy',
    songstress: 'Songstress of the Sea',
    dreamwitch: 'Dream Witch',
    lore: 'Lore Weaver',
    rose: 'Rose Knight',
    snow: 'Snow Queen',
    oath: 'Oath Keeper',
    child: 'Child of Light',
    demon: 'Demon Slayer',
    stormfox: 'Storm Fox',
    bombingoblin: "Bombin' Goblin",
    petite: 'Petite Devil',
    chaos: 'Chaos Dragon',
    stellina: 'Stellina Unicorno™',
    stellinaunicorno: 'Stellina Unicorno™',
    centaur: 'Vengeful Centaur',
    priestess: 'Twilight Priestess',
    alchemist: 'Wandering Alchemist',
    maiden: 'Shield Maiden'
  };

  // Fold accents so "Bon Appétit" matches the alias bonappetit (it used to be unrecognized).
  function normKey(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

  // Common ways people write a level or grade that used to be dropped as unrecognized:
  // "Gargantua (L5)", "Gargantua [L5]", "Gargantua Lv.5", "Gargantua level: 5", "Rose Knight (G3)".
  function loosenSuffix(raw) {
    var text = String(raw || '')
      // "Gargantua nivel 5", "Gargantua Stufe 5", "Gargantua niveau 5", "Gargantua livello 5"
      // used to drop the familiar. "Rose Knight grado 3" used to drop the hero.
      // Longer accented level words first: \b treats the accented ending of "nivå" as a boundary,
      // so the "niv" abbreviation would otherwise cut it to "levelå".
      .replace(/(^|\s)(?:cấp độ|cấp|cap độ|nivå|úroveň|uroven)(?=\s*\d)/gi, '$1level')
      .replace(/\b(?:nivel|n\u00edvel|niveau|stufe|livello|niv|seviye|d\u00fczey|duzey|poziom|szint|taso)\b\.?/gi, 'level')
      .replace(/\b(?:grado|grau)\b/gi, 'grade')
      .replace(/\b(?:rango|rang)\b/gi, 'rank')
      .replace(/(^|\s)(?:hạng|hang|rütbe|rutbe|derece)(?=\s*\d)/gi, '$1rank')
      // "Gargantua-L5", "Snow Beast.L8", "Rose Knight G3-R4": a hyphen, dash, underscore,
      // or dot before the level, grade, or rank used to drop the whole entry.
      .replace(/[-_–—.](?=\s*(?:lv|lvl|level|grade|rank|l|g|r)\s*\d)/gi, ' ');
    // "L5 Gargantua" and "G3 Rose Knight": a level or grade written before the name.
    var preLv = text.match(/^\s*(?:lv|lvl|level|l)\s*(\d{1,2})\s+(.+)$/i);
    if (preLv && !/\d/.test(preLv[2])) text = preLv[2].trim() + ' L' + preLv[1];
    var preG = text.match(/^\s*(?:grade|g)\s*([1-5])\s+(.+)$/i);
    if (preG && !/\d/.test(preG[2])) text = preG[2].trim() + ' G' + preG[1];
    var preR = text.match(/^\s*(?:rank|r)\s*([1-8])\s+(.+)$/i);
    if (preR && !/\d/.test(preR[2])) text = preR[2].trim() + ' R' + preR[1];
    // "Pact 5 Gargantua": a pact level written before the familiar name.
    var prePact = text.match(/^\s*pact\s*(\d{1,2})\s+(.+)$/i);
    if (prePact && !/\d/.test(prePact[2])) text = prePact[2].trim() + ' ' + prePact[1];
    // "Gargantua x5", "Gargantua ×5", "Gargantua *5", "Gargantua #5", "Gargantua pact 5",
    // "Gargantua P5", "Gargantua 5 lvl", "Rose Knight x3", "Rose Knight star 3":
    // these level and grade notations used to drop the whole entry as unrecognized.
    // "Gargantua ★5", "Gargantua 5★", "Rose Knight ★3": a star mark touching the number
    // used to drop the entry. "Gargantua ★ 5" already worked because of the space.
    text = text.replace(/\s*[★☆]\s*(\d{1,2})\s*$/i, ' $1')
      .replace(/\s+(\d{1,2})\s*[★☆]\s*$/i, ' $1')
      .replace(/\s+pact\s+(?:level|lv|lvl)\s*(\d{1,2})\s*$/i, ' $1')
      .replace(/\s+pl\s*(\d{1,2})\s*$/i, ' $1');
    // "Gargantua L.5", "Rose Knight G.3", "Rose Knight R.4": a dot between the letter and
    // the number used to drop the entry.
    text = text.replace(/\b(lv|lvl|level|grade|rank|l|g|r)\.(?=\d)/gi, '$1 ');
    // "Gargantua L-5" and "Gargantua L_5" used to drop the familiar.
    text = text.replace(/\b(lv|lvl|level|grade|rank|l|g|r)[-_](?=\d)/gi, '$1 ');
    text = text.replace(/\s*(?:[x×*#]\s*|pact\s*)(\d{1,2})\s*$/i, ' $1')
      // "Gargantua cấp 5" and "Gargantua poziom 5": the p ending those words was read as a pact marker,
      // so the level word was cut to "cấ" or "pozio". A spaced or attached p still means pact.
      .replace(/\s+p\s*(\d{1,2})\s*$/i, ' $1');
    var attachedP = text.match(/^(.*[^\s\d])p(\d{1,2})\s*$/i);
    if (attachedP && (resolveFamiliarName(attachedP[1]) || resolveHeroName(attachedP[1]))) text = attachedP[1] + ' ' + attachedP[2];
    text = text.replace(/\s+(\d{1,2})\s*(?:lvl|lv|level)\s*$/i, ' $1')
      .replace(/\s+stars?\s*(\d)\s*$/i, ' $1')
      // "Rose Knight 3 stars" and "Gargantua 3 stars" used to drop the whole entry.
      .replace(/\s+(\d{1,2})\s+stars?\s*$/i, ' $1')
      // "Gargantua pact-5" and "Gargantua P.5" used to drop the familiar.
      .replace(/\s+pact[-.]\s*(\d{1,2})\s*$/i, ' $1')
      .replace(/\s+p\.\s*(\d{1,2})\s*$/i, ' $1')
      // "Rose Knight grd 3" and "Rose Knight gr 3" used to drop the hero.
      .replace(/\s+(?:grd|gr)\s*([1-5])\s*$/i, ' G$1');
    return text
      .replace(/[()\[\]{}]/g, ' ')
      .replace(/\b(lv|lvl|level|grade|rank)\s*[.:]\s*(?=\d)/gi, '$1 ')
      .replace(/\b(level|grade|rank)\s*:\s*/gi, '$1 ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var FAM_MAP = {};
  CANONICAL_FAMILIARS.forEach(function (n) { FAM_MAP[normKey(n)] = n; });
  Object.keys(FAMILIAR_ALIASES).forEach(function (k) { FAM_MAP[k] = FAMILIAR_ALIASES[k]; });

  var HERO_MAP = {};
  CANONICAL_HEROES.forEach(function (n) { HERO_MAP[normKey(n)] = n; });
  Object.keys(HERO_ALIASES).forEach(function (k) { HERO_MAP[k] = HERO_ALIASES[k]; });

  function resolveFamiliarName(raw) {
    var k = normKey(raw);
    return k ? (FAM_MAP[k] || null) : null;
  }

  function splitFamiliarLevel(raw) {
    var text = String(raw || '').trim();
    var m = text.match(/^(.*?)(?:\s+(?:l|lv|lvl|level)\s*(\d{1,2})|\s+(\d{1,2}))$/i);
    if (!m) return { name: text, level: 10 };
    var level = parseInt(m[2] || m[3], 10);
    if (!isFinite(level) || level < 1 || level > 10) return { name: text, level: null, badLevel: true };
    return { name: m[1].trim(), level: level };
  }


  // "Gargantua L5 Blackwing L3" or "Rose Knight G3 Watcher G2": names separated only by spaces
  // used to be dropped as one unrecognized entry. Split only when every piece resolves to a
  // known name, so an unknown phrase stays unrecognized as typed.
  function splitSpaceSeparated(raw, kind) {
    var text = String(raw || '').trim();
    if (!/\s/.test(text)) return null;
    var words = text.split(/\s+/);
    function resolves(piece) {
      var t = loosenSuffix(piece) || piece;
      if (kind === 'fam') {
        if (resolveFamiliarName(t)) return true;
        var sp = splitFamiliarLevel(t);
        return !sp.badLevel && !!resolveFamiliarName(sp.name);
      }
      if (resolveHeroName(t)) return true;
      var noLevel = t.replace(/\s+(?:lv|lvl|level|l)\s*\d{1,3}(?=\s|$)/i, '').trim();
      if (resolveHeroName(noLevel)) return true;
      var bare = t.match(/^(.*?)\s+([1-5])$/);
      if (bare && resolveHeroName(bare[1])) return true;
      var g = splitHeroGradeRank(t, 5);
      return g.changed && !!resolveHeroName(g.name);
    }
    var pieces = [], i = 0;
    while (i < words.length) {
      var bestEnd = -1;
      for (var j = i; j < words.length; j++) {
        if (resolves(words.slice(i, j + 1).join(' '))) bestEnd = j;
      }
      if (bestEnd < 0) return null;
      pieces.push(words.slice(i, bestEnd + 1).join(' '));
      i = bestEnd + 1;
    }
    return pieces.length >= 2 ? pieces : null;
  }

  // Fullwidth and Arabic-Indic digits in a level or grade used to be stripped by the
  // name matcher. "Gargantua ٥" and "Rose Knight Ｇ３" were then sent at the default
  // level 10 or grade 5, and "Gargantua L５" was dropped as unrecognized.
  function foldNameScripts(str) {
    return String(str || '')
      .replace(/[\uff10-\uff19]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 48); })
      .replace(/[\uff21-\uff3a]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xff21 + 65); })
      .replace(/[\uff41-\uff5a]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xff41 + 97); })
      .replace(/[\u0660-\u0669]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 48); })
      .replace(/[\u06f0-\u06f9]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x06f0 + 48); })
      // Circled, superscript, and subscript digits (Gargantua ⑤, ⁵, ₅) used to be stripped,
      // so the familiar was sent at default level 10.
      .replace(/[①②③④⑤⑥⑦⑧⑨]/g, function (ch) { return String('①②③④⑤⑥⑦⑧⑨'.indexOf(ch) + 1); })
      .replace(/⑩/g, '10')
      .replace(/[❶❷❸❹❺❻❼❽❾]/g, function (ch) { return String('❶❷❸❹❺❻❼❽❾'.indexOf(ch) + 1); })
      .replace(/❿/g, '10')
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function (ch) { return String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(ch)); })
      .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, function (ch) { return String('₀₁₂₃₄₅₆₇₈₉'.indexOf(ch)); })
      // Unicode roman numerals (Gargantua Ⅴ) used to be stripped, so the familiar was sent at default level 10.
      .replace(/[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]/g, function (ch) { return String('ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ'.indexOf(ch) + 1); })
      .replace(/[ⅰⅱⅲⅳⅴⅵⅶⅷⅸⅹ]/g, function (ch) { return String('ⅰⅱⅲⅳⅴⅵⅶⅷⅸⅹ'.indexOf(ch) + 1); })
      // Fullwidth comma and ideographic comma used to keep a list as one unrecognized entry.
      .replace(/[，、]/g, ',')
      // A trailing period after a level or grade ("Gargantua L5.", "Rose Knight G3.") used to drop the entry.
      .replace(/[.!?:]+(?=\s*(?:[,;\n\r/&+|·•]|$))/g, '');
  }

  function parseFamiliarList(str) {
    var items = [], unrecognized = [], ignored = [], seen = {};
    var lastFamiliar = null, lastFamiliarLeveled = false;
    var pendingLeadLevel = null;
    var lastFamiliarSlashLevel = false;
    var famParts = [];
    // "Gargantua Lv5/10 Blackwing 3/10": the slash in a level/max was a separator, so the
    // second familiar was lost. Drop the "/10" max before splitting.
    var famText = foldNameScripts(str).replace(/(\d)\s*\/\s*10(?!\d)/g, '$1');
    famText.split(/[,;\n\r\/&+|·•]+|(?:\b(?:and|plus|with|y|und|et|e|ve|ile|en|dan|och|oraz|i|a|ja|og|ir|un)\b|(?:^|\s)(?:și|és|và)(?=\s|$)|(?<=\S)(?:와|과))/i).map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (part) {
      var more = splitSpaceSeparated(part, 'fam');
      if (more) famParts = famParts.concat(more); else famParts.push(part);
    });
    famParts.forEach(function (rawIn) {
      var raw = loosenSuffix(rawIn) || rawIn;
      // "Gargantua Lv5/10" and "Gargantua 5/10": the slash split off the max level,
      // and "10" was listed as unrecognized.
      if (/^10$/.test(raw) && lastFamiliarSlashLevel) { lastFamiliarSlashLevel = false; return; }
      // "Gargantua, L5": the comma split the level off, so Gargantua was sent at level 10.
      var loneLevel = raw.match(/^(?:l|lv|lvl|level)\s*(\d{1,2})$/i);
      if (loneLevel && lastFamiliar && !lastFamiliarLeveled) {
        var lv = parseInt(loneLevel[1], 10);
        if (lv >= 1 && lv <= 10) { lastFamiliar.n = lv; lastFamiliarLeveled = true; return; }
      }
      // "L5, Gargantua": a leading level split off by a comma used to be unrecognized,
      // and the familiar was sent at level 10.
      var leadLevel = raw.match(/^(?:l|lv|lvl|level)\s*(\d{1,2})$/i);
      if (leadLevel && !lastFamiliar) {
        var lead = parseInt(leadLevel[1], 10);
        if (lead >= 1 && lead <= 10) { pendingLeadLevel = lead; return; }
      }
      lastFamiliar = null;
      var resolved = resolveFamiliarName(raw);
      var level = 10;
      if (!resolved) {
        var split = splitFamiliarLevel(raw);
        if (split.badLevel) {
          unrecognized.push(raw);
          return;
        }
        resolved = resolveFamiliarName(split.name);
        level = split.level;
      }
      if (!resolved) {
        unrecognized.push(raw);
        return;
      }
      if (!seen[resolved] && items.length < 5) {
        seen[resolved] = true;
        if (pendingLeadLevel != null && level === 10 && !/\d/.test(raw)) {
          level = pendingLeadLevel;
          pendingLeadLevel = null;
        } else if (pendingLeadLevel != null) {
          unrecognized.push('L' + pendingLeadLevel);
          pendingLeadLevel = null;
        }
        items.push({ name: resolved, n: level });
        lastFamiliar = items[items.length - 1];
        lastFamiliarLeveled = level !== 10 || /\d/.test(raw);
        lastFamiliarSlashLevel = /\d/.test(raw);
      } else if (!seen[resolved]) {
        // More than 5 distinct familiars: the extras after the fifth were dropped with no warning.
        ignored.push(raw);
      }
    });
    if (pendingLeadLevel != null) unrecognized.push('L' + pendingLeadLevel);
    return { items: items, unrecognized: unrecognized, ignored: ignored };
  }

  function resolveHeroName(raw) {
    var k = normKey(raw);
    return k ? (HERO_MAP[k] || null) : null;
  }

  function splitHeroGradeRank(raw, defaultGrade) {
    var text = String(raw || '').trim();
    var grade = defaultGrade != null ? defaultGrade : 5;
    var rank = 8;
    var changed = false;
    var gm = text.match(/^(.*?)\s+(?:g|grade)\s*([1-5])$/i);
    if (gm) { text = gm[1].trim(); grade = parseInt(gm[2], 10); changed = true; }
    var rm = text.match(/^(.*?)\s+(?:r|rank)\s*([1-8])$/i);
    if (rm) { text = rm[1].trim(); rank = parseInt(rm[2], 10); changed = true; }
    if (!gm) {
      gm = text.match(/^(.*?)\s+(?:g|grade)\s*([1-5])$/i);
      if (gm) { text = gm[1].trim(); grade = parseInt(gm[2], 10); changed = true; }
    }
    return { name: text, grade: grade, rank: rank, changed: changed };
  }

  function parseHeroList(str, defaultGrade) {
    var g = defaultGrade != null ? defaultGrade : 5;
    var items = [], unrecognized = [], ignored = [], seen = {};
    var lastHero = null;
    var pendingLeadGrade = null, pendingLeadRank = null;
    var heroParts = [];
    foldNameScripts(str).split(/[,;\n\r\/&+|·•]+|(?:\b(?:and|plus|with|y|und|et|e|ve|ile|en|dan|och|oraz|i|a|ja|og|ir|un)\b|(?:^|\s)(?:și|és|và)(?=\s|$)|(?<=\S)(?:와|과))/i).map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (part) {
      var more = splitSpaceSeparated(part, 'hero');
      if (more) heroParts = heroParts.concat(more); else heroParts.push(part);
    });
    heroParts.forEach(function (rawIn) {
      // Hero grade colors used by the profile importer used to drop the hero from a typed list.
      // "Rose Knight (gold)" used to stay unrecognized because the parentheses hid the color.
      var colored = String(rawIn || '').replace(/[()\[\]{}]/g, ' ')
        // "Rose Knight g3r4" used to drop the hero.
        .replace(/\s+g([1-5])r([1-8])\s*$/i, ' G$1 R$2')
        .replace(/\s+(gold|legendary)(?=\s+(?:r|rank)\s*[1-8]\s*$)/i, ' G5')
        .replace(/\s+(purple|epic)(?=\s+(?:r|rank)\s*[1-8]\s*$)/i, ' G4')
        .replace(/\s+(blue|rare)(?=\s+(?:r|rank)\s*[1-8]\s*$)/i, ' G3')
        .replace(/\s+(green|uncommon)(?=\s+(?:r|rank)\s*[1-8]\s*$)/i, ' G2')
        .replace(/\s+(white|common)(?=\s+(?:r|rank)\s*[1-8]\s*$)/i, ' G1')
        .replace(/\s+(gold|legendary)\s*$/i, ' G5')
        .replace(/\s+(oro|dorado)\s*$/i, ' G5')
        .replace(/\s+(golden|goldfarben)\s*$/i, ' G5')
        .replace(/\s+(lila|morado|violeta)\s*$/i, ' G4')
        .replace(/\s+azul\s*$/i, ' G3')
        .replace(/\s+verde\s*$/i, ' G2')
        .replace(/\s+blanco\s*$/i, ' G1')
        .replace(/\s+(purple|epic)\s*$/i, ' G4')
        .replace(/\s+(blue|rare)\s*$/i, ' G3')
        .replace(/\s+(green|uncommon)\s*$/i, ' G2')
        .replace(/\s+(white|common)\s*$/i, ' G1');
      var raw = loosenSuffix(colored) || colored;
      // "Rose Knight, G3" or "Rose Knight G3, R4": the comma split the grade or rank off,
      // so the hero was sent at the default grade or rank.
      var loneGrade = raw.match(/^(?:g|grade)\s*([1-5])$/i);
      var loneRank = raw.match(/^(?:r|rank)\s*([1-8])$/i);
      if (lastHero && loneGrade && !lastHero.gradeSet) { lastHero.item.grade = parseInt(loneGrade[1], 10); lastHero.gradeSet = true; return; }
      if (lastHero && loneRank && !lastHero.rankSet) { lastHero.item.rank = parseInt(loneRank[1], 10); lastHero.rankSet = true; return; }
      // "G3, Rose Knight" and "R4, Rose Knight": a leading grade or rank split off by a comma
      // used to be unrecognized, and the hero was sent at the default grade or rank.
      if (!lastHero && loneGrade) { pendingLeadGrade = parseInt(loneGrade[1], 10); return; }
      if (!lastHero && loneRank) { pendingLeadRank = parseInt(loneRank[1], 10); return; }
      lastHero = null;
      var resolved = resolveHeroName(raw);
      var grade = g, rank = 8;
      if (!resolved) {
        // Hero level is not used by BattleSimDll, but "Rose Knight Lv 60" used to drop the hero.
        var noLevel = raw.replace(/\s+(?:lv|lvl|level|l)\s*\d{1,3}(?=\s|$)/i, '').trim();
        if (noLevel !== raw) {
          raw = noLevel;
          resolved = resolveHeroName(raw);
        }
      }
      if (!resolved) {
        // "Rose Knight 3" or "Rose Knight x3": a bare grade 1-5 after the name used to drop the hero.
        var bare = raw.match(/^(.*?)\s+([1-5])$/);
        if (bare && resolveHeroName(bare[1])) {
          resolved = resolveHeroName(bare[1]);
          grade = parseInt(bare[2], 10);
        }
      }
      if (!resolved) {
        var split = splitHeroGradeRank(raw, g);
        if (split.changed) {
          resolved = resolveHeroName(split.name);
          grade = split.grade;
          rank = split.rank;
        }
      }
      if (!resolved) {
        unrecognized.push(raw);
        return;
      }
      if (!seen[resolved] && items.length < 5) {
        seen[resolved] = true;
        var gradeSet = grade !== g;
        var rankSet = rank !== 8;
        if (pendingLeadGrade != null && !gradeSet) { grade = pendingLeadGrade; gradeSet = true; pendingLeadGrade = null; }
        else if (pendingLeadGrade != null) { unrecognized.push('G' + pendingLeadGrade); pendingLeadGrade = null; }
        if (pendingLeadRank != null && !rankSet) { rank = pendingLeadRank; rankSet = true; pendingLeadRank = null; }
        else if (pendingLeadRank != null) { unrecognized.push('R' + pendingLeadRank); pendingLeadRank = null; }
        items.push({ name: resolved, grade: grade, rank: rank });
        lastHero = { item: items[items.length - 1], gradeSet: gradeSet, rankSet: rankSet };
      } else if (!seen[resolved]) {
        ignored.push(raw);
      }
    });
    if (pendingLeadGrade != null) unrecognized.push('G' + pendingLeadGrade);
    if (pendingLeadRank != null) unrecognized.push('R' + pendingLeadRank);
    return { items: items, unrecognized: unrecognized, ignored: ignored };
  }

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

  function shareSafe(openBeds, total) { return total > 0 ? openBeds / total : 0; }
  function equalShareWithinTier(caps, beds) {
    var alloc = caps.map(function () { return 0; });
    var left = Math.max(0, Math.floor(beds));
    var active = [];
    caps.forEach(function (c, i) { if (c > 0) active.push(i); });
    while (left > 0 && active.length) {
      var share = Math.floor(left / active.length);
      if (share < 1) {
        for (var k = 0; k < active.length && left > 0; k++) {
          var i = active[k];
          if (alloc[i] < caps[i]) { alloc[i] += 1; left -= 1; }
        }
        break;
      }
      var next = [];
      active.forEach(function (i) {
        var give = Math.min(caps[i] - alloc[i], share);
        alloc[i] += give;
        left -= give;
        if (alloc[i] < caps[i]) next.push(i);
      });
      if (next.length === active.length && share > 0) {
        // everyone still has room, but floor left a remainder smaller than active count
        active = next;
        if (left < active.length) {
          for (var j = 0; j < active.length && left > 0; j++) {
            var ii = active[j];
            if (alloc[ii] < caps[ii]) { alloc[ii] += 1; left -= 1; }
          }
          break;
        }
        continue;
      }
      active = next;
    }
    return alloc;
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
        // Within one tier, share beds equally across troop types, and give a type's
        // unused share to the types that still have losses (Reddit fchvat).
        var caps = TYPES.map(function (ty) { return Math.max(0, losses[ty][ti] || 0); });
        var alloc = equalShareWithinTier(caps, left);
        TYPES.forEach(function (ty, idx) {
          var l = caps[idx];
          var w = alloc[idx];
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
    // Flooring each tier can leave open beds unused (capacity 100,000 showed 99,999 wounded).
    // Give leftover beds to cells that still have dead troops, largest remainder first.
    var leftover = openBeds - wTot;
    if (leftover > 0) {
      var cells = [];
      TYPES.forEach(function (ty) {
        TIERS.forEach(function (ti) {
          if (dead[ty][ti] > 0) cells.push({ ty: ty, ti: ti, frac: (losses[ty][ti] * (priority === 'highTierFirst' ? 1 : shareSafe(openBeds, total))) % 1 });
        });
      });
      cells.sort(function (a, b) { return b.frac - a.frac; });
      for (var ci = 0; ci < cells.length && leftover > 0; ci++) {
        var cell = cells[ci];
        var give = Math.min(leftover, dead[cell.ty][cell.ti]);
        if (give <= 0) continue;
        wounded[cell.ty][cell.ti] += give;
        dead[cell.ty][cell.ti] -= give;
        wTot += give;
        leftover -= give;
      }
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
    var front = [];
    for (var i = 0; i < layers.length; i++) {
      var nonEmpty = layers[i].filter(function (ty) {
        var s = 0;
        TIERS.forEach(function (ti) { s += num((defTroops && defTroops[ty] && defTroops[ty][ti]) || 0); });
        return s > 0;
      });
      if (nonEmpty.length) { front = nonEmpty; break; }
    }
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
      if (typeof h === 'string') {
        var rn = resolveHeroName(h);
        return rn ? { name: rn, r: 8, s: 5 } : { slug: h, r: 8, s: 5 };
      }
      var gradeRaw = (h.s != null && h.s !== '') ? h.s : h.grade;
      var gradeNum = (gradeRaw == null || gradeRaw === '') ? 5 : Math.round(num(gradeRaw));
      // Live BattleSimDll scores grade 0 like Common/White, not Gold. Do not coerce 0 to 5.
      var gradeSent = (!isFinite(gradeNum) || gradeNum <= 0) ? 1 : clamp(gradeNum, 1, 5);
      var out = { r: clamp(Math.round(num(h.r || h.rank || 8)), 1, 8), s: gradeSent };
      if (typeof h.id === 'number') out.id = h.id;
      else if (h.id) out.slug = String(h.id);
      if (h.slug) out.slug = String(h.slug);
      if (h.name) out.name = resolveHeroName(h.name) || String(h.name);
      return out;
    }).filter(Boolean).slice(0, 5);

    var familiars = (extra.familiars || []).map(function (f) {
      if (!f) return null;
      if (typeof f === 'number') return { id: f, n: 10 };
      if (typeof f === 'string') return { name: resolveFamiliarName(f) || f, n: 10 };
      var out = { n: clamp(Math.round(num(f.n || f.level || 10)), 1, 10) };
      if (typeof f.id === 'number') out.id = f.id;
      else if (f.name) out.name = resolveFamiliarName(f.name) || String(f.name);
      else if (f.id) out.name = resolveFamiliarName(f.id) || String(f.id);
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

  function trapsByTierToSlots(byTier) {
    // BattleSimDll expects 12 trap slots: 3 trap types x 4 tiers [T1,T2,T3,T4, T1,T2,T3,T4, T1,T2,T3,T4]
    var out = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (!byTier) return out;
    for (var ti = 1; ti <= 4; ti++) {
      var raw = byTier['t' + ti] != null ? byTier['t' + ti] : byTier[ti];
      var tot = Math.max(0, Math.round(num(raw)));
      if (!tot) continue;
      var base = Math.floor(tot / 3);
      var rem = tot - base * 3;
      for (var k = 0; k < 3; k++) {
        out[k * 4 + (ti - 1)] = base + (k < rem ? 1 : 0);
      }
    }
    return out;
  }

  function findClampedTroops(sideTroops, sideLabel) {
    var clamped = [];
    if (!sideTroops) return clamped;
    TYPES.forEach(function (ty) {
      var row = sideTroops[ty];
      if (!row) return;
      TIERS.forEach(function (ti) {
        var req = Math.max(0, Math.round(num(row[ti] != null ? row[ti] : row[String(ti)])));
        if (req > MAX_TROOPS_PER_CELL) {
          clamped.push({ side: sideLabel, type: ty, tier: ti, requested: req, sent: MAX_TROOPS_PER_CELL });
        }
      });
    });
    return clamped;
  }

  // Each castle trap tier is split across 3 BattleSimDll slots, and each slot is clamped to 20M,
  // so a tier total above 60,000,000 is silently reduced. Report it like the troop-cell clamp.
  function findClampedTraps(opts) {
    var out = [];
    if (!opts || normalizeMode(opts.mode) !== 'castillo') return out;
    var w = opts.wall || {};
    if (Array.isArray(w.traps)) {
      w.traps.slice(0, 12).forEach(function (x, i) {
        var req = Math.max(0, Math.round(num(x)));
        if (req > MAX_TROOPS_PER_CELL) out.push({ slot: i, tier: (i % 4) + 1, requested: req, sent: MAX_TROOPS_PER_CELL });
      });
      return out;
    }
    var byTier = w.trapsByTier || { t1: w.trapsT1, t2: w.trapsT2, t3: w.trapsT3, t4: w.trapsT4 };
    for (var ti = 1; ti <= 4; ti++) {
      var raw = byTier['t' + ti] != null ? byTier['t' + ti] : byTier[ti];
      var tot = Math.max(0, Math.round(num(raw)));
      if (!tot) continue;
      var base = Math.floor(tot / 3);
      var rem = tot - base * 3;
      var sent = 0, clamped = false;
      for (var k = 0; k < 3; k++) {
        var slot = base + (k < rem ? 1 : 0);
        if (slot > MAX_TROOPS_PER_CELL) clamped = true;
        sent += Math.min(slot, MAX_TROOPS_PER_CELL);
      }
      if (clamped) out.push({ tier: ti, requested: tot, sent: sent });
    }
    return out;
  }

  function normalizeMode(mode) {
    var m = String(mode || 'campo').trim().toLowerCase();
    if (m === 'castle') m = 'castillo';
    if (m !== 'campo' && m !== 'castillo' && m !== 'wonder') m = 'campo';
    return m;
  }

  function buildPayload(input, opts) {
    opts = opts || {};
    var mode = normalizeMode(opts.mode);
    var seed = clamp(Math.round(num(opts.seed != null ? opts.seed : 1)) || 1, 1, 1000);
    var payload = {
      mode: mode,
      seed: seed,
      wonderType: opts.wonderType || '',
      attacker: mapSidePayload(input.attacker || {}, opts.attacker),
      defender: mapSidePayload(input.defender || {}, opts.defender)
    };
    if (mode === 'castillo') {
      var w = opts.wall || {};
      var hpBlank = (w.hp === '' || w.hp == null);
      var trapsArr;
      if (Array.isArray(w.traps)) {
        trapsArr = w.traps.slice(0, 12);
        while (trapsArr.length < 12) trapsArr.push(0);
      } else {
        trapsArr = trapsByTierToSlots(w.trapsByTier || { t1: w.trapsT1, t2: w.trapsT2, t3: w.trapsT3, t4: w.trapsT4 });
      }
      payload.wall = {
        hp: hpBlank ? DEFAULT_CASTLE_WALL_HP : Math.max(0, num(w.hp)),
        def: w.def !== '' && w.def != null ? Math.max(0, num(w.def)) : '',
        tower: w.tower !== '' && w.tower != null ? Math.max(0, num(w.tower)) : '',
        traps: trapsArr
      };
    }
    return payload;
  }

  function toSimulatorResult(apiRes, input, opts) {
    var params = (input && input.params) || {};
    var attWoundedPct = params.attackerWoundedPct != null ? num(params.attackerWoundedPct) : 60;
    var priority = params.woundedPriority || 'proportional';
    var walkbackWarnPct = params.walkbackWarnPct != null ? num(params.walkbackWarnPct) : 55;
    var mode = apiRes.mode || 'campo';

    var attStart = Math.round(num(apiRes.attacker && apiRes.attacker.sent && apiRes.attacker.sent.total));
    var defStart = Math.round(num(apiRes.defender && apiRes.defender.sent && apiRes.defender.sent.total));
    var attLoss = gridFromApi(apiRes.attacker && apiRes.attacker.lost && apiRes.attacker.lost.byTier);
    var defLoss = gridFromApi(apiRes.defender && apiRes.defender.lost && apiRes.defender.lost.byTier);
    var attSurv = Math.max(0, attStart - attLoss.total);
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
    var hasWall = !!(apiRes.wall && (num(apiRes.wall.startHp) > 0 || (apiRes.wall.trapsStart || []).some(function (x) { return num(x) > 0; })));
    var verdict, verdictDetail;
    if (attStart <= 0) {
      winner = 'defender'; verdict = 'No Attack'; verdictDetail = 'Attacker has no troops entered.';
    } else if (defStart <= 0 && (!hasWall || winner === 'attacker')) {
      winner = 'attacker'; verdict = 'Empty Target'; verdictDetail = hasWall ? ('Defender had 0 troops; attacker broke the wall in ' + apiRes.steps + ' steps.') : 'Defender has no troops entered.';
    } else if (defStart <= 0 && hasWall && winner === 'defender') {
      if (attSurv <= 0) {
        verdict = 'CAPPED';
        verdictDetail = 'BattleSimDll: attacker wiped (0 survivors) against wall & traps in ' + apiRes.steps + ' steps.';
      } else {
        verdict = 'WALL HOLDS';
        verdictDetail = 'BattleSimDll: wall held with ' + Math.round(num(apiRes.wall.endHp)).toLocaleString('en-US') + ' HP left (' + attSurv.toLocaleString('en-US') + ' attacker survivors).';
      }
    } else if (winner === 'attacker') {
      if (mode === 'wonder') {
        verdict = 'WONDER CAPTURED';
        verdictDetail = 'BattleSimDll: attacker takes the Wonder in ' + apiRes.steps + ' steps (' + attSurv.toLocaleString('en-US') + ' attacker survivors).';
      } else if (defInf.overflow) {
        verdict = 'BURN';
        verdictDetail = 'BattleSimDll: attacker wins in ' + apiRes.steps + ' steps. Estimated infirmary overflow: ' + defInf.deadTotal.toLocaleString('en-US') + ' reds.';
      } else {
        verdict = 'ATTACKER WINS';
        verdictDetail = 'BattleSimDll: attacker wins in ' + apiRes.steps + ' steps. All defender losses fit in entered infirmary beds.';
      }
    } else if (attSurv <= 0) {
      verdict = 'CAPPED';
      verdictDetail = 'BattleSimDll: attacker wiped (0 survivors) in ' + apiRes.steps + ' steps — leader captured if deployed.';
    } else if (mode === 'wonder') {
      verdict = 'DEFENDER HOLDS';
      verdictDetail = 'BattleSimDll: defender holds the Wonder after ' + apiRes.steps + ' steps (' + attSurv.toLocaleString('en-US') + ' attacker survivors).';
    } else {
      verdict = 'WALKBACK';
      verdictDetail = 'BattleSimDll: defender holds after ' + apiRes.steps + ' steps — ' + attSurv.toLocaleString('en-US') + ' attacker troops walked back.';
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
      mode: mode,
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
        survived: attSurv,
        lossPct: attLossPct,
        wounded: attSplit.woundedTotal,
        dead: attSplit.deadTotal,
        casualtySplit: attSplit,
        formation: input && input.attacker && input.attacker.formation
      },
      defender: {
        start: defStart,
        losses: defLoss,
        survived: Math.max(0, defStart - defLoss.total),
        lossPct: defLossPct,
        infirmary: defInf,
        formation: input && input.defender && input.defender.formation
      },
      counter: describeCounter(input && input.attacker && input.attacker.troops, input && input.defender && input.defender.troops, input && input.defender && input.defender.formation),
      wall: apiRes.wall || null,
      clampedTroops: findClampedTroops(input && input.attacker && input.attacker.troops, 'attacker')
        .concat(findClampedTroops(input && input.defender && input.defender.troops, 'defender')),
      clampedTraps: findClampedTraps(opts || (input && input.lordsSimOpts)),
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
        result: toSimulatorResult(data, input, opts),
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
    DEFAULT_CASTLE_WALL_HP: DEFAULT_CASTLE_WALL_HP,
    MAX_TROOPS_PER_CELL: MAX_TROOPS_PER_CELL,
    FORM_LAYERS: FORM_LAYERS,
    CANONICAL_FAMILIARS: CANONICAL_FAMILIARS.slice(),
    CANONICAL_HEROES: CANONICAL_HEROES.slice(),
    trapsByTierToSlots: trapsByTierToSlots,
    buildPayload: buildPayload,
    toSimulatorResult: toSimulatorResult,
    simulateRemote: simulateRemote,
    fetchCatalog: fetchCatalog,
    splitInfirmary: splitInfirmary,
    splitCasualtiesByPct: splitCasualtiesByPct,
    describeCounter: describeCounter,
    resolveFamiliarName: resolveFamiliarName,
    parseFamiliarList: parseFamiliarList,
    resolveHeroName: resolveHeroName,
    parseHeroList: parseHeroList
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.OnlyLordsSimClient = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
