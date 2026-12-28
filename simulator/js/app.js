/*!
 * OnlyLords — app.js (UI). Depends on battle-engine.js, presets.js, heroes.js, and lords-sim-client.js.
 */
(function () {
  'use strict';
  var E = window.OnlyLordsEngine, P = window.OnlyLordsPresets, H = window.OnlyLordsHeroes, SC = window.OnlyLordsSimClient;
  var STORE_KEY = 'onlylords.v2.state', CALIB_KEY = 'onlylords.v1.calibration';
  var TYPES = E.TYPES, TIERS = E.TIERS, TN = E.TYPE_NAMES;
  var SHORT = { inf: 'Inf', rng: 'Rng', cav: 'Cav', siege: 'Siege' };

  // ---------- helpers ----------
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
  function compact(n) { n = Number(n) || 0; var a = Math.abs(n); if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M'; if (a >= 1e3) return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'k'; return String(Math.round(n)); }
  function pct(n) { return (Number(n) || 0).toFixed(1) + '%'; }
  // accepts "1.2m", "500k", "1,234", "367.01"
  function parseNum(v) {
    if (typeof v === 'number') return v;
    var s = String(v || '').trim().toLowerCase();
    // "1.5M troops" and "800k soldiers" used to be unreadable, so the previous count stayed.
    s = s.replace(/\s+(?:troops|troop|soldiers|soldier|units)$/i, '');
    // Fullwidth digits and punctuation (１２３４, １，２００) used to be treated as unreadable.
    s = s.replace(/[０-９]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 48); })
      .replace(/，/g, ',').replace(/．/g, '.').replace(/＋/g, '+').replace(/－/g, '-').replace(/％/g, '%');
    s = s.replace(/[\u0660-\u0669]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 48); }).replace(/[\u06f0-\u06f9]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x06f0 + 48); }).replace(/\u066c/g, ',').replace(/\u066b/g, '.');
    // Apostrophe and non-breaking or thin-space thousands separators (1'200'000, 1 200 000)
    // used to be treated as unreadable, so the previous value stayed.
    s = s.replace(/['’   ]/g, '');
    // Unicode minus and dashes (−500, –500) used to be unreadable, so a negative troop count stayed at the previous value.
    s = s.replace(/[−–—]/g, '-');
    // "450 percent" and "450pct" used to be unreadable.
    s = s.replace(/\s*(?:percent|pct)$/i, '%');
    // "1.2 million", "1.5mil", "1.5 mln", and "1.5 mio" used to be unreadable.
    // Rewrite before the decimal-comma check so "1,5 million" stays 1.5 million.
    // Fullwidth m/k suffixes (1.5ｍ) used to be unreadable.
    s = s.replace(/ｍ$/i, 'm').replace(/ｋ$/i, 'k');
    // A trailing period after a million word (1.5 mio., 1.5 million.) used to be unreadable.
    s = s.replace(/\.$/, '');
    // "1.5 mill" and "1.5 mill." used to be unreadable.
    s = s.replace(/\s*(?:millions?|million|mil|mln|mio|mill|millionen|millones|milioni|milione|milhões|milhoes|milhão|milhao|milyon|miljoen|millón|millon|juta|milion(?:a|ów|ow|e|y)?|miljon(?:er)?|млн|миллион(?:а|ов)?|milioane|millió|millio|milijon(?:ų|u)?|triệu|ล้าน|مليون|мільйон(?:а|и|ів)?|milion(?:u|ů)?|milijonas|milijono|milijoni|miljoni|miljonit|jt)\.?$/i, 'm');
    s = s.replace(/\s*(?:thousands?|thou|tausend|mille|mila|milhares|bin|duizend|ribu|tysięcy|tysiecy|tysiące|tysiace|tysiąc|tysiac|tusen|тыс|тысяч(?:а|и)?|mii|ezer|tisuća|tisuca|tūkstančių|tukstanciu|nghìn|ngàn|ngan|พัน|ألف|الف|tsd|tisíc|tisic|tisíce|тисяч(?:а|і)?|tūkstančiai|tuhat|tuhatta|rb)\.?$/i, 'k');
    // Japanese/Chinese 万/萬 is 10,000. "150万" used to be read as 150.
    var man = s.match(/^(-?\d+(?:\.\d+)?)\s*[万萬]$/);
    if (man) s = String(Number(man[1]) * 10000);
    // Chinese/Japanese 百万/百萬 (million), 千万/千萬 (10 million), 亿/億 (100 million), 千 (thousand),
    // Korean 백만, 천만, 억, 만, 천, and Thai แสน, หมื่น used to be unreadable or read without the unit.
    s = scaleCjkUnit(s);
    // A single comma with 1 or 2 following digits is a decimal comma (1,2m = 1.2m).
    // Commas used as thousands separators (1,200 or 1,200,000) are still removed.
    if (/^-?\d+,\d{1,2}(?:[mk%]|e[+-]?\d+)?$/i.test(s)) s = s.replace(',', '.');
    // European grouping with a decimal comma (1.234,5 = 1234.5) was read as 1.2345.
    if (/^-?\d{1,3}(?:\.\d{3})+,\d{1,2}(?:[mk%])?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    // European grouping with a decimal comma and three fraction digits (1.200,000 = 1200).
    if (/^-?\d{1,3}(?:\.\d{3})+,\d{3}(?:[mk%])?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    // European thousands grouping with two or more dot groups (1.200.000 = 1200000).
    // A single dot group such as 1.200 stays a decimal point.
    if (/^-?\d{1,3}(?:\.\d{3}){2,}(?:[mk%])?$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(/[, _]/g, '');
    if (!s) return 0;
    var mult = 1;
    if (/[mk%]$/.test(s)) { var u = s.slice(-1); s = s.slice(0, -1); mult = u === 'm' ? 1e6 : u === 'k' ? 1e3 : 1; }
    var n = parseFloat(s);
    return isFinite(n) ? n * mult : 0;
  }
  function scaleCjkUnit(s) {
    var units = [['(?:千万|千萬|천만)', 1e7], ['(?:百万|百萬|백만)', 1e6], ['(?:亿|億|억)', 1e8], ['万|萬|만', 1e4], ['千|천', 1e3], ['แสน', 1e5], ['หมื่น', 1e4]];
    for (var i = 0; i < units.length; i++) {
      var m = s.match(new RegExp('^(-?\\d+(?:\\.\\d+)?)\\s*(?:' + units[i][0] + ')$'));
      if (m) return String(Number(m[1]) * units[i][1]);
    }
    return s;
  }
  // True when the text is a number parseNum can read (optional sign, decimal point or
  // decimal comma, thousands separators, k/m/% suffix). "abc" and "12x" are not.
  function isNumericEntry(v) {
    var raw = String(v == null ? '' : v).trim().toLowerCase().replace(/['’   ]/g, '');
    raw = raw.replace(/\s+(?:troops|troop|soldiers|soldier|units)$/i, '');
    raw = raw.replace(/[−–—]/g, '-');
    raw = raw.replace(/[\uff10-\uff19]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 48); }).replace(/\uff0c/g, ',').replace(/\uff0e/g, '.').replace(/\uff0b/g, '+').replace(/\uff0d/g, '-').replace(/％/g, '%');
    raw = raw.replace(/[٠-٩]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 48); }).replace(/[۰-۹]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x06f0 + 48); }).replace(/٬/g, ',').replace(/٫/g, '.');
    if (/^-?\d{1,3}(?:\.\d{3})+,\d{1,2}(?:[mk%])?$/.test(raw)) return true;
    if (/^-?\d{1,3}(?:\.\d{3})+,\d{3}(?:[mk%])?$/.test(raw)) return true;
    if (/^-?\d{1,3}(?:\.\d{3}){2,}(?:[mk%])?$/.test(raw)) return true;
    raw = raw.replace(/\s*(?:percent|pct)$/i, '%');
    raw = raw.replace(/ｍ$/i, 'm').replace(/ｋ$/i, 'k');
    raw = raw.replace(/\.$/, '');
    raw = raw.replace(/\s*(?:millions?|mil|mln|mio|mill|millionen|millones|milioni|milione|milhões|milhoes|milhão|milhao|milyon|miljoen|millón|millon|juta|milion(?:a|ów|ow|e|y)?|miljon(?:er)?|млн|миллион(?:а|ов)?|milioane|millió|millio|milijon(?:ų|u)?|triệu|ล้าน|مليون|мільйон(?:а|и|ів)?|milion(?:u|ů)?|milijonas|milijono|milijoni|miljoni|miljonit|jt)\.?$/i, 'm');
    raw = raw.replace(/\s*(?:thousands?|thou|tausend|mille|mila|milhares|bin|duizend|ribu|tysięcy|tysiecy|tysiące|tysiace|tysiąc|tysiac|tusen|тыс|тысяч(?:а|и)?|mii|ezer|tisuća|tisuca|tūkstančių|tukstanciu|nghìn|ngàn|ngan|พัน|ألف|الف|tsd|tisíc|tisic|tisíce|тисяч(?:а|і)?|tūkstančiai|tuhat|tuhatta|rb)\.?$/i, 'k');
    var manRaw = raw.match(/^(-?\d+(?:\.\d+)?)\s*[万萬]$/);
    if (manRaw) raw = String(Number(manRaw[1]) * 10000);
    raw = scaleCjkUnit(raw);
    var s = raw.replace(/[, _]/g, '');
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?[mk%]?$/.test(s);
  }
  function parseTime(v) {
    var s = String(v || '').trim(); if (!s) return 0;
    // A trailing period ("1 min.", "2 minutes.") used to be read as the leading seconds.
    s = s.replace(/\.+$/, '');
    // A period after an abbreviated unit inside the time ("1 min. 30 sec.", "1 hr. 30 min.")
    // used to be read as the leading seconds. A decimal point sits between digits and stays.
    s = s.replace(/([^\W\d_])\./g, '$1');
    // Accented and Cyrillic time words are not matched by \b, which only treats ASCII letters as word characters.
    s = s.replace(/(^|\s)(?:minută|másodperc|oră|óra)(?=\s|$)/gi, function (m, lead) {
      var word = m.slice(lead.length).toLowerCase();
      if (word === 'minută' || word === 'másodperc') return lead + (word === 'minută' ? 'min' : 'sec');
      return lead + 'hour';
    });
    s = s.replace(/(^|\s)(?:минута|минуты|минут)(?=\s|$)/gi, '$1min')
      .replace(/(^|\s)(?:секунда|секунды|секунд)(?=\s|$)/gi, '$1sec')
      .replace(/(^|\s)(?:час|часа|часов)(?=\s|$)/gi, '$1hour');
    // Localized minute, hour, and second words used to be read as the leading seconds.
    s = s.replace(/\b(?:minutos?|minuten|minuto|minuti|minuut|dakika|menit|minuta|minuty|minut|perc|minută|minuta)\b/gi, 'min')
      .replace(/\b(?:segundos?|sekunden|sekunde|sek\.?|secondi|secondes?|seconden|saniye|detik|sekund|sekunder|másodperc|masodperc)\b/gi, 'sec')
      .replace(/\b(?:horas?|stunden|stunde|ore|ora|oră|heures?|uur|saat|jam|godzina|godziny|timme|timmar|óra)\b/gi, 'hour');
    // "1 minuto y 30 segundos" used to be read as 1 second because the conjunction stayed.
    // Vietnamese, Thai, Arabic, Japanese, Korean, and Chinese minute, hour, and second words
    // used to be read as the leading seconds. These scripts have no ASCII word boundary,
    // and a unit can touch the next number (1分30秒), so they are replaced directly.
    s = s.replace(/(?:phút|giây)/gi, function (w) { return w.toLowerCase() === 'phút' ? ' min ' : ' sec '; })
      .replace(/giờ/gi, ' hour ')
      .replace(/วินาที/g, ' sec ').replace(/นาที/g, ' min ').replace(/ชั่วโมง/g, ' hour ')
      .replace(/(?:دقائق|دقيقة)/g, ' min ').replace(/(?:ثواني|ثانية)/g, ' sec ').replace(/(?:ساعات|ساعة)/g, ' hour ')
      .replace(/時間|시간/g, ' hour ').replace(/分钟|分鐘|분/g, ' min ').replace(/小时|小時/g, ' hour ').replace(/秒|초/g, ' sec ').replace(/分/g, ' min ');
    s = s.replace(/\s+/g, ' ').trim();
    // "1 minuto y 30 segundos" used to be read as 1 second because the conjunction stayed.
    s = s.replace(/\b(?:and|y|und|e|et|en)\b/gi, ' ').replace(/(^|\s)(?:và|va)(?=\s|$)/gi, '$1 ').replace(/และ|と|和|와|과/g, ' ').replace(/(^|\s)و(?=\s|$)/g, '$1 ');
    // Fullwidth and Arabic-Indic digits, and a fullwidth colon, used to be unreadable,
    // so a reference time like "１０５" dropped the reference and "1:４５" was read as 1:00.
    s = s.replace(/[０-９]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 48); })
      .replace(/[\u0660-\u0669]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 48); })
      .replace(/[\u06f0-\u06f9]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x06f0 + 48); })
      .replace(/：/g, ':').replace(/．/g, '.').replace(/，/g, ',').replace(/٫/g, '.');
    // "1h" and "1h2m" used to be read as 1 second.
    // "2 mins", "1 minute", and "1m45" used to be read as the leading number of seconds.
    // "1'45", "1′45", and "1’45" used to be read as 1 second.
    var ap = s.match(/^(\d+)\s*['′’]\s*(\d+(?:[.,]\d+)?)\s*(?:"|″|”)?$/);
    if (ap) return Number(ap[1]) * 60 + parseFloat(ap[2].replace(',', '.'));
    // "1.5h" and "1.5 hours" used to be read as 1.5 seconds.
    var hd = s.match(/^(\d+[.,]\d+)\s*h(?:r|rs|our|ours)?$/i);
    if (hd) return parseFloat(hd[1].replace(',', '.')) * 3600;
    var hs = s.match(/^(\d+)\s*h(?:r|rs|our|ours)?\s*(?:(\d+)\s*m(?:in(?:ute)?s?)?)?\s*(?:(\d+(?:[.,]\d+)?)\s*(?:s(?:ec(?:ond)?s?)?)?)?$/i);
    if (hs) return Number(hs[1]) * 3600 + (hs[2] ? Number(hs[2]) * 60 : 0) + (hs[3] ? parseFloat(hs[3].replace(',', '.')) : 0);
    // "1m45s" used to be read as 1 second.
    // "1.5m", "1,5 min", and "2.5 minutes" used to be read as the leading seconds.
    var md = s.match(/^(\d+[.,]\d+)\s*m(?:in(?:ute)?s?)?$/i);
    if (md) return parseFloat(md[1].replace(',', '.')) * 60;
    var ms = s.match(/^(\d+)\s*m(?:in(?:ute)?s?)?\s*(?:(\d+(?:[.,]\d+)?)\s*(?:s(?:ec(?:ond)?s?)?)?)?$/i);
    if (ms) return Number(ms[1]) * 60 + (ms[2] ? parseFloat(ms[2].replace(',', '.')) : 0);
    var so = s.match(/^(\d+(?:[.,]\d+)?)\s*s(?:ec(?:ond)?s?)?$/i);
    if (so) s = so[1];
    // Decimal comma in seconds (60,5 or 1:00,5) was read as 60.
    s = s.replace(/(\d),(\d)/g, '$1.$2');
    if (s.indexOf(':') >= 0) { return s.split(':').reduce(function (acc, p) { return acc * 60 + (parseFloat(p) || 0); }, 0); }
    return parseFloat(s) || 0;
  }
  function getPath(o, path) { return path.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function setPath(o, path, val) { var ks = path.split('.'); var last = ks.pop(); var t = ks.reduce(function (a, k) { if (a[k] == null || typeof a[k] !== 'object') a[k] = {}; return a[k]; }, o); t[last] = val; }
  function toast(msg) { $all('.toast').forEach(function (x) { x.remove(); }); var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 1800); }
  function download(name, blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }

  // ---------- state ----------
  function presetByKey(key) { return P.ARMY_PRESETS.filter(function (p) { return p.key === key; })[0]; }
  function defaultState() {
    var mix = presetByKey(P.DEFAULT_ATTACKER_PRESET);
    var trap = presetByKey('inf_trap');
    return {
      attacker: { troops: mix.build(), formation: mix.formation, stats: clone(P.STAT_PROFILES[mix.profile].stats), statProfile: mix.profile, armyPreset: mix.key, label: mix.name + ' — ' + mix.note },
      defender: { troops: trap.build(), formation: trap.formation, stats: clone(P.STAT_PROFILES[trap.profile].stats), statProfile: trap.profile, armyPreset: trap.key, label: trap.name, infirmaryCapacity: 800000, currentWounded: 0 },
      params: clone(E.DEFAULT_PARAMS),
      walk: { refTiles: '', refTime: '', refTroop: 'cav-5', marches: [{ label: 'Filler 1', tiles: '', time: '' }, { label: 'Filler 2', tiles: '', time: '' }] },
      rally: H.defaultRallyState()
    };
  }
  var state = lsGet(STORE_KEY, null);
  if (!state || !state.attacker || !state.defender) state = defaultState();
  state.params = E.mergeParams(state.params);
  if (!state.walk) state.walk = defaultState().walk;
  if (!state.rally) state.rally = H.defaultRallyState();
  if (!Array.isArray(state.rally.roster)) state.rally.roster = [];
  if (!Array.isArray(state.rally.lineup) || state.rally.lineup.length !== 5) {
    var kept = (state.rally.lineup || []).slice(0, 5);
    while (kept.length < 5) kept.push('');
    state.rally.lineup = kept;
  }
  if (state.rally.includeHeroSkills == null) state.rally.includeHeroSkills = true;
  if (state.rally.boostInfoIncludesHeroSkills == null) state.rally.boostInfoIncludesHeroSkills = false;
  if (!state.engine) state.engine = 'lordssim';
  if (!state.battleMode) state.battleMode = 'campo';
  if (!state.battleSeed) state.battleSeed = 1;
  if (!state.extras) {
    state.extras = {
      attacker: { debuffs: { atk: 0, def: 0, hp: 0 }, counters: { inf: 0, rng: 0, cav: 0 }, mana: { inf: 0, rng: 0, cav: 0 }, familiars: '', leader: true, fury: false, rally: false },
      defender: { debuffs: { atk: 0, def: 0, hp: 0 }, counters: { inf: 0, rng: 0, cav: 0 }, mana: { inf: 0, rng: 0, cav: 0 }, heroes: '', familiars: '', leader: true, fury: false, rally: false },
      wall: { hp: '', def: '', tower: '', trapsT4: 0, trapsT3: 0, trapsT2: 0, trapsT1: 0 }
    };
  }
  function repairSides() {
    ['attacker', 'defender'].forEach(function (sd) {
      var side = state[sd];
      if (!side || typeof side !== 'object') return;
      if (!side.troops || typeof side.troops !== 'object' || Array.isArray(side.troops)) side.troops = {};
      TYPES.forEach(function (ty) {
        if (!side.troops[ty] || typeof side.troops[ty] !== 'object') side.troops[ty] = {};
        TIERS.forEach(function (ti) {
          var v = side.troops[ty][ti];
          side.troops[ty][ti] = v == null || v === '' ? 0 : Math.max(0, Math.floor(Number(v) || 0));
        });
      });
    });
  }
  // Corrupt or hand-edited saved state crashed the page on load (missing troops, junk roster
  // entries, marches not a list) or sent text troop counts into the fight. Repair it on load.
  (function repairSavedState() {
    var def = defaultState();
    function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
    function numOr(v, fallback) {
      if (typeof v === 'number') return isFinite(v) ? v : fallback;
      if (typeof v === 'string' && isNumericEntry(v)) return parseNum(v);
      return fallback;
    }
    ['attacker', 'defender'].forEach(function (sd) {
      var side = state[sd];
      if (!isObj(side.troops)) side.troops = clone(def[sd].troops);
      TYPES.forEach(function (ty) {
        if (!isObj(side.troops[ty])) side.troops[ty] = {};
        TIERS.forEach(function (ti) {
          var v = side.troops[ty][ti];
          side.troops[ty][ti] = v == null || v === '' ? 0 : Math.max(0, Math.floor(numOr(v, 0)));
        });
      });
      if (!isObj(side.stats)) side.stats = clone(def[sd].stats);
      ['army', 'typed', 'bonuses'].forEach(function (k) { if (side.stats[k] != null && !isObj(side.stats[k])) delete side.stats[k]; });
      // Older saved states can hold negative stats, which the engines use as 0. Show 0 (blank).
      (function clampStats(o) {
        Object.keys(o).forEach(function (k) {
          var v = o[k];
          if (isObj(v)) clampStats(v);
          else if (typeof v === 'number' && v < 0) o[k] = 0;
        });
      })(side.stats);
    });
    state.defender.infirmaryCapacity = Math.max(0, numOr(state.defender.infirmaryCapacity, 0));
    state.defender.currentWounded = Math.max(0, numOr(state.defender.currentWounded, 0));
    state.rally.roster = state.rally.roster.filter(function (h) { return isObj(h) && h.id; });
    if (!isObj(state.extras)) state.extras = null;
    else ['attacker', 'defender', 'wall'].forEach(function (k) { if (!isObj(state.extras[k])) state.extras[k] = clone(def.extras ? def.extras[k] : {}) || {}; });
    if (!state.extras) {
      state.extras = {
        attacker: { debuffs: { atk: 0, def: 0, hp: 0 }, counters: { inf: 0, rng: 0, cav: 0 }, mana: { inf: 0, rng: 0, cav: 0 }, familiars: '', leader: true, fury: false, rally: false },
        defender: { debuffs: { atk: 0, def: 0, hp: 0 }, counters: { inf: 0, rng: 0, cav: 0 }, mana: { inf: 0, rng: 0, cav: 0 }, heroes: '', familiars: '', leader: true, fury: false, rally: false },
        wall: { hp: '', def: '', tower: '', trapsT4: 0, trapsT3: 0, trapsT2: 0, trapsT1: 0 }
      };
    }
    ['attacker', 'defender'].forEach(function (sd) {
      var ex = state.extras[sd];
      ['debuffs', 'counters', 'mana'].forEach(function (k) {
        if (!isObj(ex[k])) ex[k] = {};
        Object.keys(ex[k]).forEach(function (f) { if (typeof ex[k][f] === 'number' && ex[k][f] < 0) ex[k][f] = 0; });
      });
    });
    if (!isObj(state.walk)) state.walk = clone(def.walk);
    if (!Array.isArray(state.walk.marches)) state.walk.marches = clone(def.walk.marches);
    state.walk.marches = state.walk.marches.filter(isObj);
    if (state.engine !== 'legacy' && state.engine !== 'lordssim') state.engine = 'lordssim';
  })();
  // A saved or imported state with an unknown formation key (corrupt storage, hand-edited calibration
  // file) crashed the side panel on load: formationOrder() read E.FORMATIONS[fk].layers of undefined.
  function validFormation(fk, fallback) {
    return (fk && E.FORMATIONS && Object.prototype.hasOwnProperty.call(E.FORMATIONS, fk)) ? fk : fallback;
  }
  state.attacker.formation = validFormation(state.attacker.formation, 'cav_phalanx');
  state.defender.formation = validFormation(state.defender.formation, 'inf_phalanx');
  if (['campo', 'castillo', 'wonder'].indexOf(state.battleMode) < 0) state.battleMode = 'campo';
  var saveTimer = null;
  function saveNow() { clearTimeout(saveTimer); saveTimer = null; lsSet(STORE_KEY, state); }
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 250); }
  window.addEventListener('pagehide', saveNow);
  window.addEventListener('beforeunload', saveNow);
  var lastInput = null, lastResult = null;

  // ---------- tabs ----------
  $all('.tab').forEach(function (b) {
    b.addEventListener('click', function () {
      $all('.tab').forEach(function (x) { x.classList.toggle('active', x === b); });
      $all('.tabpane').forEach(function (p) { p.classList.toggle('active', p.id === 'tab-' + b.dataset.tab); });
      if (b.dataset.tab === 'calib') renderCalib();
      window.scrollTo(0, 0);
    });
  });

  // ---------- side panel ----------
  function formationOrder(fk) {
    fk = validFormation(fk, 'inf_phalanx');
    var layers = (state.engine !== 'legacy' && SC && SC.FORM_LAYERS && SC.FORM_LAYERS[fk])
      ? SC.FORM_LAYERS[fk]
      : E.FORMATIONS[fk].layers;
    return layers.map(function (layer, i) {
      var names = layer.map(function (t) { return SHORT[t]; }).join(' + ');
      return i === 0 ? '<b>' + names + '</b>' : names;
    }).join(' → ');
  }

  function renderSide(side) {
    var s = state[side], el = $('#side-' + side);
    var isDef = side === 'defender';
    var presetOpts = P.ARMY_PRESETS.map(function (p) { return '<option value="' + p.key + '"' + (s.armyPreset === p.key ? ' selected' : '') + '>' + esc(p.name) + (p.side !== side ? ' (as ' + side + ')' : '') + '</option>'; });
    presetOpts.sort(function (a, b) { var A = a.indexOf('(as ') >= 0, B = b.indexOf('(as ') >= 0; return A === B ? 0 : A ? 1 : -1; });
    var profileKeys = Object.keys(P.STAT_PROFILES);
    var h = '';
    h += '<div class="sidehead"><h2>' + (isDef ? '🛡 Defender' : '🗡 Attacker / Rally') + '</h2><div class="total" data-total>0</div></div>';
    h += '<label>Army preset<select data-act="preset"><option value="">— pick a preset —</option>' + presetOpts.join('') + '</select></label>';
    h += '<label>Stat preset<select data-act="profile"><option value="">Custom</option>' + profileKeys.map(function (k) { return '<option value="' + k + '"' + (s.statProfile === k ? ' selected' : '') + '>' + esc(P.STAT_PROFILES[k].name) + '</option>'; }).join('') + '</select></label>';
    h += '<p class="muted small" data-profile-note>' + esc(s.statProfile && P.STAT_PROFILES[s.statProfile] ? P.STAT_PROFILES[s.statProfile].source : 'Custom stats. Pick a preset or edit the numbers below.') + '</p>';
    h += '<div class="muted small" data-note>' + esc(s.label || '') + '</div>';
    // quick fill
    h += '<details class="sub"><summary>Quick fill (size · ' + esc(P.RATIO_ORDER) + ' · tiers)</summary>';
    h += '<div class="grid2"><label>Size<select data-qf="size">' + P.SIZES.map(function (z) { return '<option value="' + z.n + '">' + z.label + '</option>'; }).join('') + '</select></label>';
    h += '<label>Ratio (' + esc(P.RATIO_ORDER) + ')<select data-qf="comp">' + P.COMPOSITIONS.map(function (c) { return '<option value="' + c.key + '">' + c.label + '</option>'; }).join('') + '</select></label>';
    h += '<label class="span2">Tier mix<select data-qf="mix">' + P.TIER_MIXES.map(function (m) { return '<option value="' + m.key + '">' + m.label + '</option>'; }).join('') + '</select></label></div>';
    h += '<div class="row"><button class="btn sm" data-act="fill">Fill troops</button><button class="btn sm ghost" data-act="clear">Clear troops</button></div></details>';
    // troops grid
    h += '<h4 style="margin-top:10px">Troops (type × tier) <span class="muted small" style="text-transform:none">· type 1.2m / 500k</span></h4>';
    h += '<table class="tgrid"><thead><tr><th class="ty"></th>' + TYPES.map(function (ty) { return '<th><span class="dot ' + ty + '"></span>' + SHORT[ty] + '</th>'; }).join('') + '</tr></thead><tbody>';
    [5, 4, 3, 2, 1].forEach(function (ti) {
      h += '<tr><th class="ty">T' + ti + '</th>';
      TYPES.forEach(function (ty) { h += '<td><input inputmode="decimal" data-path="troops.' + ty + '.' + ti + '" value="' + (s.troops[ty][ti] || '') + '" placeholder="0" aria-label="' + TN[ty] + ' T' + ti + '"></td>'; });
      h += '</tr>';
    });
    h += '<tr><th class="ty">Σ</th>' + TYPES.map(function (ty) { return '<td class="sum" data-sum="' + ty + '"></td>'; }).join('') + '</tr>';
    h += '</tbody></table>';
    // formation
    h += '<h4 style="margin-top:10px">Formation</h4><div class="forms">';
    E.FORMATION_KEYS.forEach(function (fk) {
      var f = E.FORMATIONS[fk];
      h += '<button class="form' + (s.formation === fk ? ' on' : '') + '" data-form="' + fk + '">' + esc(f.name) + '<small>front: ' + ((state.engine !== 'legacy' && SC && SC.FORM_LAYERS && SC.FORM_LAYERS[fk]) ? SC.FORM_LAYERS[fk] : f.layers)[0].map(function (t) { return SHORT[t]; }).join('+') + '</small></button>';
    });
    h += '</div><div class="order" data-order>Hit order (front → back): ' + formationOrder(s.formation) + '</div>';
    h += '<details class="sub"><summary>Edit stats (%)</summary>';
    h += '<table class="sgrid"><thead><tr><th class="ty">Typed</th><th>ATK %</th><th>DEF %</th><th>HP %</th></tr></thead><tbody>';
    TYPES.forEach(function (ty) {
      h += '<tr><th class="ty"><span class="dot ' + ty + '"></span>' + SHORT[ty] + '</th>';
      ['atk', 'def', 'hp'].forEach(function (k) { h += '<td><input inputmode="decimal" data-path="stats.typed.' + ty + '.' + k + '" value="' + (getPath(s, 'stats.typed.' + ty + '.' + k) || '') + '" placeholder="0"></td>'; });
      h += '</tr>';
    });
    h += '<tr><th class="ty" title="Army stats add on top of every typed stat">Army</th>';
    ['atk', 'def', 'hp'].forEach(function (k) { h += '<td><input inputmode="decimal" data-path="stats.army.' + k + '" value="' + (getPath(s, 'stats.army.' + k) || '') + '" placeholder="0"></td>'; });
    h += '</tr></tbody></table>';
    h += '<p class="muted small">Army % adds straight onto each typed % (e.g. 1370% Cav ATK + 409% Army ATK = 1779%). If your in-game stats screen already shows the total, leave Army at 0.</p>';
    h += '<h4>Extra bonuses (toggle on to add to every type)</h4>';
    ['skins', 'artifacts', 'familiars'].forEach(function (b) {
      var bo = getPath(s, 'stats.bonuses.' + b) || {};
      h += '<div class="bonus"><button class="btn sm tog' + (bo.on ? ' on' : '') + '" data-tog="' + b + '">' + (bo.on ? '✓ ' : '') + b.charAt(0).toUpperCase() + b.slice(1) + '</button>';
      ['atk', 'def', 'hp'].forEach(function (k) { h += '<input inputmode="decimal" data-path="stats.bonuses.' + b + '.' + k + '" value="' + (bo[k] || '') + '" placeholder="' + k.toUpperCase() + ' %">'; });
      h += '</div>';
    });
    h += '<div class="eff" data-eff></div></details>';
    if (isDef) {
      h += '<details class="sub" open><summary>🏥 Infirmary</summary><div class="grid2">';
      h += '<label>Infirmary capacity<input inputmode="decimal" data-path="infirmaryCapacity" value="' + (s.infirmaryCapacity || '') + '" placeholder="e.g. 800k"></label>';
      h += '<label>Current wounded<input inputmode="decimal" data-path="currentWounded" value="' + (s.currentWounded || '') + '" placeholder="0"></label></div>';
      h += '<div class="beds" data-beds></div></details>';
    }
    el.innerHTML = h;
    updateSideSummary(side);
  }

  function updateSideSummary(side) {
    var s = state[side], el = $('#side-' + side);
    $('[data-total]', el).textContent = fmt(E.totalTroops(s.troops)) + ' troops';
    TYPES.forEach(function (ty) { var c = $('[data-sum="' + ty + '"]', el); if (c) c.textContent = compact(E.typeTotal(s.troops, ty)); });
    var isDll = state.engine !== 'legacy';
    var statsForEff = s.stats;
    var selHeroes = side === 'attacker' ? selectedLineupHeroes() : [];
    var armBonuses = selHeroes.length ? H.lineupBonuses(selHeroes, { includeHeroSkills: false, boostInfoIncludesHeroSkills: false }) : null;
    var armSummary = armBonuses ? H.formatBonusSummary(armBonuses) : '';
    if (side === 'attacker') statsForEff = isDll ? attackerStatsForLordsSim() : attackerStatsForSim();
    var eff = E.effectiveBonuses(statsForEff);
    var effEl = $('[data-eff]', el);
    if (effEl) {
      var prefix = (side === 'attacker' && isDll) ? 'Stats sent to BattleSimDll: ' : 'Effective totals used by the engine: ';
      var tail = '';
      if (side === 'attacker' && selHeroes.length) {
        if (isDll) {
          tail = armSummary
            ? ' <span class="muted">· includes Armaments (' + esc(armSummary) + '); IGG engine adds hero skills</span>'
            : ' <span class="muted">· ' + selHeroes.length + ' hero' + (selHeroes.length === 1 ? '' : 'es') + ' selected (0% rally combat Armament bonus); IGG engine adds hero skills</span>';
        } else {
          tail = ' <span class="muted">· includes selected Legacy JS hero skills' + (armSummary ? ' + Armaments (' + esc(armSummary) + ')' : '') + '</span>';
        }
      }
      effEl.innerHTML = prefix + E.SOLDIERS.map(function (ty) { return '<span class="dot ' + ty + '"></span>' + SHORT[ty] + ' <b>' + eff[ty].atk.toFixed(1) + '/' + eff[ty].def.toFixed(1) + '/' + eff[ty].hp.toFixed(1) + '</b>'; }).join(' · ') + ' <span class="muted">(ATK/DEF/HP %)</span>' + tail;
    }
    var beds = $('[data-beds]', el);
    if (beds) {
      var open = Math.max(0, Math.max(0, parseNum(s.infirmaryCapacity)) - Math.max(0, parseNum(s.currentWounded)));
      var tot = E.totalTroops(s.troops);
      beds.innerHTML = 'Open beds: <b>' + fmt(open) + '</b>' + (tot > open ? ' · <span style="color:var(--red)">⚠ ' + fmt(tot - open) + ' troops would die as reds if fully wiped</span>' : ' · <span style="color:var(--green)">whole army fits</span>');
    }
  }

  function bindSide(side) {
    var el = $('#side-' + side);
    el.addEventListener('input', function (e) {
      var path = e.target.dataset && e.target.dataset.path;
      if (!path) return;
      // Unreadable text ("abc") used to be stored as 0, which zeroed a stat, a troop cell,
      // or the infirmary. Keep the stored value instead.
      var rawSide = String(e.target.value).trim();
      if (rawSide !== '' && !isNumericEntry(rawSide)) { save(); return; }
      var v = parseNum(e.target.value);
      // Stats, infirmary capacity, and current wounded cannot be negative. The engines use 0
      // for a negative stat, and a negative current wounded showed more open beds than the
      // infirmary capacity (800,100 of 800,000). Store 0 instead.
      if (v < 0 && (path.indexOf('stats.') === 0 || path === 'infirmaryCapacity' || path === 'currentWounded')) v = 0;
      if (path.indexOf('troops.') === 0) {
        v = Math.max(0, Math.floor(v));
        state[side].armyPreset = '';
        var psel = $('[data-act=preset]', el);
        if (psel) psel.value = '';
      }
      setPath(state[side], path, v);
      state[side].label = state[side].label && state[side].label.indexOf('(edited)') < 0 ? state[side].label + ' (edited)' : state[side].label;
      if (path.indexOf('stats.') === 0) {
        state[side].statProfile = '';
        state[side].armyPreset = '';
        var sel = $('[data-act=profile]', el);
        if (sel) sel.value = '';
        var psel2 = $('[data-act=preset]', el);
        if (psel2) psel2.value = '';
        var note = $('[data-profile-note]', el);
        if (note) note.textContent = 'Custom stats. Preset cleared so your edits stick.';
      }
      updateSideSummary(side); save();
    });
    el.addEventListener('change', function (e) {
      var troopPath = e.target.dataset && e.target.dataset.path;
      if (troopPath && troopPath.indexOf('troops.') === 0) {
        var stored = getPath(state[side], troopPath);
        if (String(e.target.value) !== String(stored)) e.target.value = stored;
      } else if (troopPath && (troopPath.indexOf('stats.') === 0 || troopPath === 'infirmaryCapacity' || troopPath === 'currentWounded')) {
        var storedSide = getPath(state[side], troopPath);
        var shownSide = (storedSide == null || storedSide === 0 || storedSide === '') ? '' : String(storedSide);
        if (e.target.value.trim() !== shownSide && !(shownSide !== '' && parseNum(e.target.value) === storedSide && isNumericEntry(e.target.value))) e.target.value = shownSide;
      }
      var act = e.target.dataset && e.target.dataset.act;
      if (act === 'preset' && e.target.value) {
        var p = P.ARMY_PRESETS.filter(function (x) { return x.key === e.target.value; })[0];
        state[side].troops = p.build(); state[side].formation = p.formation; state[side].stats = clone(P.STAT_PROFILES[p.profile].stats);
        state[side].statProfile = p.profile;
        state[side].armyPreset = p.key;
        state[side].label = p.name + (p.note ? ' — ' + p.note : '');
        renderSide(side); save(); toast('Loaded ' + p.name);
      } else if (act === 'profile') {
        state[side].armyPreset = '';
        var armySel = $('[data-act=preset]', el);
        if (armySel) armySel.value = '';
        if (!e.target.value) {
          state[side].statProfile = '';
          var note = $('[data-profile-note]', el);
          if (note) note.textContent = 'Custom stats. Pick a preset or edit the numbers below.';
          save();
        } else {
          var pr = P.STAT_PROFILES[e.target.value];
          state[side].stats = clone(pr.stats);
          state[side].statProfile = e.target.value;
          renderSide(side); save(); toast('Stats: ' + pr.name);
        }
      }
    });
    el.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.dataset.form) { state[side].formation = t.dataset.form; $all('.form', el).forEach(function (b) { b.classList.toggle('on', b === t); }); $('[data-order]', el).innerHTML = 'Hit order (front → back): ' + formationOrder(t.dataset.form); save(); }
      else if (t.dataset.tog) { var b = t.dataset.tog; var cur = getPath(state[side], 'stats.bonuses.' + b) || {}; cur.on = !cur.on; setPath(state[side], 'stats.bonuses.' + b, cur); t.classList.toggle('on', cur.on); t.textContent = (cur.on ? '✓ ' : '') + b.charAt(0).toUpperCase() + b.slice(1); updateSideSummary(side); save(); }
      else if (t.dataset.act === 'fill') {
        var n = parseNum($('[data-qf=size]', el).value);
        var comp = P.COMPOSITIONS.filter(function (c) { return c.key === $('[data-qf=comp]', el).value; })[0];
        var mix = P.TIER_MIXES.filter(function (m) { return m.key === $('[data-qf=mix]', el).value; })[0];
        state[side].troops = P.buildArmy(n, comp.ratio, mix.mix); state[side].label = compact(n) + ' ' + comp.label + ' · ' + mix.label; state[side].armyPreset = '';
        renderSide(side); save();
      } else if (t.dataset.act === 'clear') { state[side].troops = E.emptyTroops(); state[side].label = ''; state[side].armyPreset = ''; renderSide(side); save(); }
    });
  }

  // ---------- params / assumptions ----------
  var PARAM_UI = [
    { k: 'counterBonus', label: 'Counter bonus (×)', min: 1, max: 2.5, step: 0.05, help: 'Damage multiplier when the attacking type counters the target (Inf→Ranged, Ranged→Cav, Cav→Inf; all soldiers→Siege). Community range ~1.5–2.0.' },
    { k: 'counteredPenalty', label: 'Countered penalty (×)', min: 0.3, max: 1, step: 0.05, help: 'Damage multiplier when the target counters the attacker.' },
    { k: 'hpWeight', label: 'HP-to-ATK weight', min: 0, max: 1.5, step: 0.05, help: 'How much of the HP bonus % counts. 1.0 = face value. Chat-12 rule of thumb (1% HP ≈ 0.5–0.9% ATK) is NOT official — adjustable approximation.' },
    { k: 'damageScale', label: 'Damage scale (×)', min: 0.25, max: 3, step: 0.05, help: 'Global kill-speed knob. Fit this first against real reports.' },
    { k: 'defFactor', label: 'DEF factor', min: 0, max: 20, step: 0.5, help: 'Mitigation = ATK ÷ (ATK + factor × DEF), per troop. Higher = DEF matters more.' },
    { k: 'rounds', label: 'Attack waves', min: 1, max: 30, step: 1, help: '40 s battle, 1 s first hit then every 3 s = 14 waves.' },
    { k: 'moraleBreakPct', label: 'Morale / retreat at attacker loss %', min: 10, max: 100, step: 5, help: 'Battle ends early as a walkback if the attacker loses this share. 100 = fights the full timer.' },
    { k: 'walkbackWarnPct', label: 'Walkback-risk warning at %', min: 10, max: 100, step: 5, help: 'Flags a win as risky when attacker losses are above this.' },
    { k: 'attackerWoundedPct', label: 'Attacker losses wounded (%)', min: 0, max: 100, step: 1, help: 'Share of attacker losses that come home wounded. The rest are dead. Default 60% wounded / 40% dead is an estimate from two real rally reports on Epic Nerf\'s account: 225,600 wounded vs 150,400 dead, and 808,792 wounded vs 548,169 dead (59.6% / 40.4%). It is not IGG\'s hidden formula. Wonder and Castle rallies are not separately measured — move this if a report from that target differs.' }
  ];
  function renderParams() {
    var p = state.params, h = '<div class="params">';
    PARAM_UI.forEach(function (u) {
      h += '<div class="param"><label>' + u.label + '</label><div class="range"><input type="range" min="' + u.min + '" max="' + u.max + '" step="' + u.step + '" value="' + p[u.k] + '" data-param="' + u.k + '"><output>' + p[u.k] + '</output></div><div class="help">' + u.help + '</div>';
      if (u.k === 'attackerWoundedPct') {
        h += '<div class="chips"><button type="button" class="btn sm' + (Number(p[u.k]) === 60 ? ' on' : '') + '" data-wounded="60">60/40 rally reports</button><button type="button" class="btn sm' + (Number(p[u.k]) === 0 ? ' on' : '') + '" data-wounded="0">All dead</button><button type="button" class="btn sm' + (Number(p[u.k]) === 100 ? ' on' : '') + '" data-wounded="100">All wounded</button></div>';
      }
      h += '</div>';
    });
    h += '<div class="param"><label>Infirmary bed priority</label><select data-param="woundedPriority"><option value="proportional"' + (p.woundedPriority === 'proportional' ? ' selected' : '') + '>Proportional across tiers</option><option value="highTierFirst"' + (p.woundedPriority === 'highTierFirst' ? ' selected' : '') + '>High tiers first</option></select><div class="help">How open beds are shared. Unverified — confirm with a real report.</div></div>';
    h += '</div><div class="row"><button class="btn sm" id="params-reset">Reset to defaults</button></div>';
    if (state.engine !== 'legacy') {
      h += '<p class="estimate" id="dll-assumptions-note">IGG BattleSimDll is selected. The combat sliders above, except Attacker losses wounded (%) and the walkback-risk warning, are Legacy JS knobs and are not sent to BattleSimDll. Castle wall and traps, deployed hero skills, familiars, debuffs, counters, and mana are handled by BattleSimDll. The notes below describe the Legacy JS estimate.</p>';
    }
    h += '<h4>Verified inputs</h4><ul class="facts">' +
      '<li>Troop ATK/DEF/HP/speed per tier: Lords Mobile Wiki troop attributes.</li>' +
      '<li>Counters: <b>Infantry beats Ranged, Ranged beats Cavalry, Cavalry beats Infantry</b> (wiki + your own correction). All soldiers beat Siege.</li>' +
      '<li>Lineup hit order: wiki Army Lineup grids. Wedges put two types on the front.</li>' +
      '<li>Army % stacks additively onto typed % (chat 12).</li></ul>' +
      '<h4>Approximations (tune these)</h4><ul class="facts">' +
      '<li>Each wave, every squad hits the enemy\'s current front layer; wedge damage splits by HP pool.</li>' +
      '<li>Damage = troops × ATK × mitigation × counter × scale. Kills = damage ÷ HP. Both sides hit at once.</li>' +
      '<li>Attacker wins only by clearing every defender before the timer. Otherwise: walkback.</li>' +
      '<li>Attacker losses split into wounded and dead. The 60/40 default is an estimate from two real rally reports, not a Wonder-vs-Castle measurement and not IGG\'s formula.</li>' +
      '<li>Defender losses fill open infirmary beds first; the rest die as reds (burn).</li>' +
      '<li>Not modeled yet: hero squad damage, wall heroes, traps/walls, familiar active skills, mana troops, rally-lead debuffs.</li></ul>';
    $('#params').innerHTML = h;
  }
  $('#params').addEventListener('input', function (e) {
    var k = e.target.dataset.param; if (!k) return;
    state.params[k] = k === 'woundedPriority' ? e.target.value : parseFloat(e.target.value);
    var o = e.target.parentNode.querySelector('output'); if (o) o.textContent = e.target.value;
    if (k === 'attackerWoundedPct') {
      $all('[data-wounded]').forEach(function (b) { b.classList.toggle('on', Number(b.dataset.wounded) === Number(state.params.attackerWoundedPct)); });
    }
    updateSplitNote();
    save();
  });
  $('#params').addEventListener('change', function (e) { if (e.target.dataset.param === 'woundedPriority') { state.params.woundedPriority = e.target.value; save(); } });
  $('#params').addEventListener('click', function (e) {
    if (e.target.id === 'params-reset') { state.params = clone(E.DEFAULT_PARAMS); renderParams(); updateSplitNote(); save(); toast('Defaults restored'); }
    else if (e.target.dataset && e.target.dataset.wounded != null) {
      state.params.attackerWoundedPct = parseFloat(e.target.dataset.wounded);
      renderParams(); updateSplitNote(); save();
    }
  });
  function splitPercents(woundedPct) {
    var w = Math.round(Number(woundedPct) * 10) / 10;
    var d = Math.round((100 - Number(woundedPct)) * 10) / 10;
    return { wounded: w, dead: d, label: w + '% wounded / ' + d + '% dead' };
  }
  function updateSplitNote() {
    var sp = splitPercents(state.params.attackerWoundedPct);
    var note = $('#split-note');
    if (note) note.innerHTML = 'Attacker casualty estimate: <b>' + esc(sp.label) + '</b>. Calibrated to real rally reports (225,600 wounded / 150,400 dead, and 808,792 / 548,169 ≈ 59.6% / 40.4%). Not IGG\'s hidden formula. Wonder and Castle rallies can differ — change the split under Model Assumptions.';
    var sum = $('#assumptions-summary');
    if (sum) sum.textContent = '⚙ Model Assumptions (v' + E.VERSION + ' — ' + sp.label + ' estimate)';
  }

  // ---------- run ----------
  function selectedLineupHeroes() {
    return H.lineupHeroes(state.rally.roster, state.rally.lineup);
  }
  function heroSimOpts() {
    return {
      includeHeroSkills: !!state.rally.includeHeroSkills && !state.rally.boostInfoIncludesHeroSkills,
      boostInfoIncludesHeroSkills: !!state.rally.boostInfoIncludesHeroSkills
    };
  }
  function attackerStatsForSim() {
    var heroes = selectedLineupHeroes();
    if (!heroes.length) return clone(state.attacker.stats);
    return H.applyLineupToStats(state.attacker.stats, heroes, heroSimOpts()).stats;
  }
  function attackerStatsForLordsSim() {
    // Apply selected heroes' Armament totals only; BattleSimDll + bonos.py apply deployed hero skills from IGG's table.
    return H.attackerStatsForBattleSim(state.attacker.stats, selectedLineupHeroes());
  }
  function parseFamiliarNames(str) {
    if (SC && typeof SC.parseFamiliarList === 'function') return SC.parseFamiliarList(str);
    return { items: String(str || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 5).map(function (name) { return { name: name, n: 10 }; }), unrecognized: [] };
  }
  function parseDefenderHeroNames(str) {
    if (SC && typeof SC.parseHeroList === 'function') return SC.parseHeroList(str, 5);
    return { items: String(str || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 5).map(function (name) { return { name: name, grade: 5, rank: 8 }; }), unrecognized: [] };
  }
  function buildLordsSimOpts() {
    var heroes = selectedLineupHeroes().map(function (h) { return { slug: h.id, name: h.name, grade: H.battleSimGrade(h) }; });
    var exA = (state.extras && state.extras.attacker) || {};
    var exD = (state.extras && state.extras.defender) || {};
    var exW = (state.extras && state.extras.wall) || {};
    var atkFams = parseFamiliarNames(exA.familiars);
    var defFams = parseFamiliarNames(exD.familiars);
    var defHeroes = parseDefenderHeroNames(exD.heroes);
    return {
      mode: state.battleMode || 'campo',
      seed: Math.max(1, Math.min(1000, parseInt(state.battleSeed, 10) || 1)),
      attacker: {
        heroes: heroes,
        includeHeroSkills: !!state.rally.includeHeroSkills && !state.rally.boostInfoIncludesHeroSkills,
        familiars: atkFams.items,
        unrecognizedFamiliars: atkFams.unrecognized,
        ignoredFamiliars: atkFams.ignored || [],
        leader: exA.leader !== false,
        fury: !!exA.fury,
        rally: !!exA.rally,
        debuffs: exA.debuffs || { atk: 0, def: 0, hp: 0 },
        counters: exA.counters || { inf: 0, rng: 0, cav: 0 },
        mana: exA.mana || { inf: 0, rng: 0, cav: 0 }
      },
      defender: {
        heroes: defHeroes.items,
        unrecognizedHeroes: defHeroes.unrecognized,
        ignoredHeroes: defHeroes.ignored || [],
        includeHeroSkills: true,
        familiars: defFams.items,
        unrecognizedFamiliars: defFams.unrecognized,
        ignoredFamiliars: defFams.ignored || [],
        leader: exD.leader !== false,
        fury: !!exD.fury,
        rally: false,
        debuffs: exD.debuffs || { atk: 0, def: 0, hp: 0 },
        counters: exD.counters || { inf: 0, rng: 0, cav: 0 },
        mana: exD.mana || { inf: 0, rng: 0, cav: 0 }
      },
      wall: { hp: exW.hp, def: exW.def, tower: exW.tower, trapsT4: exW.trapsT4 || 0, trapsT3: exW.trapsT3 || 0, trapsT2: exW.trapsT2 || 0, trapsT1: exW.trapsT1 || 0 }
    };
  }
  function buildInput(forLordsSim) {
    return {
      attacker: { troops: clone(state.attacker.troops), formation: state.attacker.formation, stats: forLordsSim ? attackerStatsForLordsSim() : attackerStatsForSim() },
      defender: { troops: clone(state.defender.troops), formation: state.defender.formation, stats: clone(state.defender.stats), infirmaryCapacity: parseNum(state.defender.infirmaryCapacity), currentWounded: parseNum(state.defender.currentWounded) },
      params: clone(state.params)
    };
  }
  function scrollToResults() {
    var header = document.querySelector('header.top');
    var el = $('#results');
    var top = el.getBoundingClientRect().top + window.pageYOffset - (header ? header.offsetHeight : 0) - 8;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  function renderEngineError(errMsg) {
    var el = $('#results'); el.classList.remove('hidden');
    el.innerHTML = '<div class="engine-error"><h3>BattleSimDll engine unavailable</h3>' +
      '<p>' + esc(errMsg) + '</p>' +
      '<p class="muted small">No silent fallback was used — results were not substituted with the old JS formula.</p>' +
      '<div class="row wrap"><button type="button" class="btn primary" id="btn-retry-dll">↻ Retry BattleSimDll</button>' +
      '<button type="button" class="btn ghost" id="btn-run-legacy">Run Legacy JS Estimate (not IGG)</button></div></div>';
  }
  var runSeq = 0;
  var lastRunMeta = null;
  function captureRunMeta(input, opts, isDll) {
    var sel = selectedLineupHeroes();
    var armBonuses = H.lineupBonuses(sel, { includeHeroSkills: false, boostInfoIncludesHeroSkills: false });
    return {
      isDll: !!isDll,
      mode: state.battleMode || 'campo',
      baseStats: clone(state.attacker.stats),
      sentStats: clone(input.attacker.stats),
      armamentBonuses: armBonuses,
      armamentSummary: H.formatBonusSummary(armBonuses),
      combatTotal: H.rallyCombatTotal(armBonuses),
      heroes: sel.map(function (h) {
        var st = H.heroArmamentStatus(h);
        return {
          id: h.id,
          name: h.name,
          originalGrade: h.gradeUnknown ? 0 : h.grade,
          sentGrade: H.battleSimGrade(h),
          level: h.level,
          armState: st.state,
          combatTotal: st.combatTotal,
          combatSummary: st.summary,
          ignoredCount: st.ignoredCount
        };
      }),
      input: clone(input),
      opts: opts ? clone(opts) : null,
      compareWithoutArmaments: null
    };
  }
  function runLegacy(scroll) {
    lastInput = buildInput(false);
    lastRunMeta = captureRunMeta(lastInput, null, false);
    lastResult = E.simulate(lastInput);
    lastResult.isLordsSim = false;
    lastResult.engine = 'Legacy JS v' + lastResult.version;
    renderResults(lastResult, lastInput, lastRunMeta);
    if (scroll) scrollToResults();
  }
  function run(scroll) {
    if (state.engine === 'legacy') {
      runLegacy(scroll);
      return;
    }
    if (!SC) {
      renderEngineError('BattleSimDll client failed to load. Refresh the page, or choose Legacy JS estimate (offline, not IGG) if you want the old formula.');
      if (scroll) scrollToResults();
      return;
    }
    var seq = ++runSeq;
    var btn = $('#run');
    var origText = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Running BattleSimDll…'; }
    var input = buildInput(true);
    var opts = buildLordsSimOpts();
    var meta = captureRunMeta(input, opts, true);
    SC.simulateRemote(input, opts).then(function (resp) {
      if (seq !== runSeq) return;
      lastInput = input;
      lastResult = resp.result;
      lastRunMeta = meta;
      renderResults(lastResult, lastInput, lastRunMeta);
      if (scroll) scrollToResults();
    }).catch(function (err) {
      if (seq !== runSeq) return;
      renderEngineError(err && err.message ? err.message : String(err));
      if (scroll) scrollToResults();
    }).finally(function () {
      if (seq === runSeq && btn) { btn.disabled = false; btn.textContent = origText || '⚔ Simulate'; }
    });
  }
  function runCompareWithoutArmaments() {
    if (!SC || !lastResult || !lastRunMeta || !lastRunMeta.isDll || !lastRunMeta.opts) return;
    var btn = $('#btn-compare-no-arm');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Running BattleSimDll without Armaments…'; }
    var noArmInput = clone(lastRunMeta.input);
    noArmInput.attacker.stats = clone(lastRunMeta.baseStats);
    SC.simulateRemote(noArmInput, lastRunMeta.opts).then(function (resp) {
      lastRunMeta.compareWithoutArmaments = resp.result;
      renderResults(lastResult, lastInput, lastRunMeta);
    }).catch(function (err) {
      toast('Comparison failed: ' + (err && err.message ? err.message : String(err)));
      if (btn) { btn.disabled = false; btn.textContent = '⚖ Compare without Armaments (re-runs BattleSimDll)'; }
    });
  }
  $('#run').addEventListener('click', function () { run(true); });
  function lineupFromHeroNames(names) {
    var roster = Array.isArray(state.rally.roster) ? state.rally.roster : (state.rally.roster = []);
    var lineup = ['', '', '', '', ''];
    (names || []).slice(0, 5).forEach(function (entry, i) {
      var name = entry && typeof entry === 'object' ? entry.name : entry;
      var key = String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      var hero = roster.filter(function (h) { return h && String(h.name || '').toLowerCase().replace(/[^a-z0-9]/g, '') === key; })[0];
      if (!hero) {
        hero = H.normalizeHero({ name: name, grade: entry && typeof entry === 'object' && entry.grade != null ? entry.grade : 5 });
        if (hero) roster.push(hero);
      } else if (entry && typeof entry === 'object' && entry.grade != null) {
        hero.grade = entry.grade;
        hero.gradeUnknown = false;
      }
      if (hero && entry && typeof entry === 'object' && entry.rank != null) hero.rank = entry.rank;
      if (hero && lineup.indexOf(hero.id) < 0) lineup[i] = hero.id;
    });
    return lineup;
  }
  function defenderHeroText(h) {
    var grade = h.gradeUnknown || h.grade == null ? 5 : h.grade;
    var text = h.name + ' G' + grade;
    if (h.rank != null && Number(h.rank) !== 8) text += ' rank ' + h.rank;
    return text;
  }
  $('#swap-sides').addEventListener('click', function () {
    var a = state.attacker, d = state.defender;
    state.attacker = { troops: d.troops, formation: d.formation, stats: d.stats, statProfile: d.statProfile || '', armyPreset: d.armyPreset || '', label: d.label };
    state.defender = { troops: a.troops, formation: a.formation, stats: a.stats, statProfile: a.statProfile || '', armyPreset: a.armyPreset || '', label: a.label, infirmaryCapacity: d.infirmaryCapacity, currentWounded: d.currentWounded };
    if (state.extras && state.extras.attacker && state.extras.defender) {
      var exA = clone(state.extras.attacker), exD = clone(state.extras.defender);
      // Swap deployed heroes too: the old attacker lineup becomes the new defender's hero list,
      // and the old defender heroes become the new attacker lineup (matched to the Scout roster by name,
      // added at G5 with no Armament when the roster does not have them). Previously the attacker lineup
      // stayed on the attacker and the old defender heroes were dropped.
      var prevDefHeroes = parseDefenderHeroNames(exD.heroes || '').items;
      var prevAtkHeroes = selectedLineupHeroes();
      delete exD.heroes;
      delete exA.heroes;
      // Keep grade (and a non-default rank) when the old attacker lineup becomes defender text.
      // Previously only the name was kept, so a later swap back restored every hero at G5.
      exA.heroes = prevAtkHeroes.map(defenderHeroText).join(', ');
      state.extras.attacker = exD;
      state.extras.defender = exA;
      state.rally.lineup = lineupFromHeroNames(prevDefHeroes);
      syncEngineUi();
      renderHeroes();
    }
    renderSide('attacker'); renderSide('defender'); save(); toast('Sides swapped');
  });

  function modeLabel(m) { return m === 'wonder' ? 'Wonder' : m === 'castillo' ? 'Castle' : 'Field'; }
  function verdictClass(r) { return r.verdict === 'BURN' ? 'att burn' : r.winner === 'attacker' ? 'att' : 'def'; }

  function lossTable(losses, extraCols) {
    var rows = '';
    TYPES.forEach(function (ty) {
      var any = TIERS.some(function (ti) { return losses[ty][ti] > 0; }) || (extraCols && TIERS.some(function (ti) { return extraCols.some(function (c) { return c.data[ty][ti] > 0; }); }));
      if (!any) return;
      var sum = TIERS.reduce(function (a, ti) { return a + losses[ty][ti]; }, 0);
      rows += '<tr><td><span class="dot ' + ty + '"></span>' + SHORT[ty] + '</td>' + TIERS.map(function (ti) { return '<td>' + (losses[ty][ti] ? compact(losses[ty][ti]) : '·') + '</td>'; }).join('') + '<td><b>' + compact(sum) + '</b></td></tr>';
    });
    if (!rows) rows = '<tr><td colspan="7" class="muted">No losses</td></tr>';
    return '<div class="tablewrap"><table class="ltable"><thead><tr><th>Type</th>' + TIERS.map(function (t) { return '<th>T' + t + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function sweepHtml(list, which, current) {
    return '<div class="sweep">' + list.map(function (s) {
      var cls = s.verdict === 'BURN' ? 'burn' : s.winner === 'attacker' ? 'att' : 'def';
      return '<button class="sw' + (s.formation === current ? ' cur' : '') + '" data-sweep="' + which + '" data-fk="' + s.formation + '"><div class="t">' + esc(s.name) + '</div><div class="vv ' + cls + '">' + esc(s.verdict) + '</div><div class="s">Atk −' + pct(s.attackerLossPct) + ' · Def −' + pct(s.defenderLossPct) + (s.defenderDead ? ' · ' + compact(s.defenderDead) + ' reds' : '') + '</div></button>';
    }).join('') + '</div>';
  }

  function renderResultArmamentsHtml(r, meta) {
    if (!meta) return '';
    var hasHeroes = meta.heroes && meta.heroes.length > 0;
    var hasArm = meta.combatTotal > 0;
    var h = '<div class="result-arm-box' + (hasArm ? '' : ' none') + '">';
    h += '<h3>' + (hasArm ? '✓ Attacker Heroes &amp; Armaments Counted in This Fight' : 'Attacker Heroes &amp; Armaments in This Fight') + '</h3>';
    if (!hasHeroes) {
      h += '<p class="muted small">No Scout heroes were selected for this fight, so <b>0% Armament bonuses</b> were added to Attacker stats.</p>';
      if (r.isLordsSim) {
        var defH0 = (meta.opts && meta.opts.defender && meta.opts.defender.heroes) || [];
        var defH0Note = defH0.length
          ? ('Defender heroes sent: ' + defH0.map(defenderHeroLabel).join(', ') + '.')
          : 'No defender heroes entered (add them under BattleSimDll extras if the defender has wall/garrison heroes).';
        h += '<div class="audit-note">IGG BattleSimDll adds deployed hero battle skills on the server. ' + esc(defH0Note) + '</div>';
        var unrec0 = [];
        if (meta.opts && meta.opts.attacker && meta.opts.attacker.unrecognizedFamiliars && meta.opts.attacker.unrecognizedFamiliars.length) {
          unrec0.push('Attacker familiars: ' + meta.opts.attacker.unrecognizedFamiliars.join(', '));
        }
        if (meta.opts && meta.opts.defender && meta.opts.defender.unrecognizedHeroes && meta.opts.defender.unrecognizedHeroes.length) {
          unrec0.push('Defender heroes: ' + meta.opts.defender.unrecognizedHeroes.join(', '));
        }
        if (meta.opts && meta.opts.defender && meta.opts.defender.unrecognizedFamiliars && meta.opts.defender.unrecognizedFamiliars.length) {
          unrec0.push('Defender familiars: ' + meta.opts.defender.unrecognizedFamiliars.join(', '));
        }
        if (unrec0.length) {
          h += '<div class="audit-warn" style="margin-top:6px">⚠ Unrecognized name(s) were not sent to BattleSimDll — check spelling: ' + esc(unrec0.join(' · ')) + '</div>';
        }
        var ign0 = [];
        if (meta.opts && meta.opts.attacker && meta.opts.attacker.ignoredFamiliars && meta.opts.attacker.ignoredFamiliars.length) ign0.push('Attacker familiars: ' + meta.opts.attacker.ignoredFamiliars.join(', '));
        if (meta.opts && meta.opts.defender && meta.opts.defender.ignoredHeroes && meta.opts.defender.ignoredHeroes.length) ign0.push('Defender heroes: ' + meta.opts.defender.ignoredHeroes.join(', '));
        if (meta.opts && meta.opts.defender && meta.opts.defender.ignoredFamiliars && meta.opts.defender.ignoredFamiliars.length) ign0.push('Defender familiars: ' + meta.opts.defender.ignoredFamiliars.join(', '));
        if (ign0.length) {
          h += '<div class="audit-warn" style="margin-top:6px">⚠ Only 5 are sent to BattleSimDll. Not sent: ' + esc(ign0.join(' · ')) + '</div>';
        }
      }
      h += '</div>';
      return h;
    }
    h += '<div class="result-hero-list">';
    meta.heroes.forEach(function (hero) {
      var cls = hero.armState === 'combat' ? 'ok' : (hero.armState === 'missing' ? 'warn' : '');
      var tag = hero.armState === 'combat'
        ? ('✓ ' + hero.combatSummary)
        : (hero.armState === 'missing' ? '⚠ No Armament saved' : '0% rally combat');
      var gWarn = hero.originalGrade === 0 ? ' · ⚠ G0 ranked as Common' : '';
      h += '<span class="result-hero-pill ' + cls + '"><b>' + esc(hero.name) + '</b> · ' + esc(tag + gWarn) + '</span>';
    });
    h += '</div>';
    if (hasArm) {
      h += '<div class="stat-delta-row"><b>Armament bonuses added to Attacker:</b> ' + esc(meta.armamentSummary) + '</div>';
    } else {
      h += '<div class="stat-delta-row"><b>Armament bonuses added to Attacker:</b> None (0% rally combat stats from selected heroes).</div>';
    }
    var baseEff = E.effectiveBonuses(meta.baseStats);
    var sentEff = E.effectiveBonuses(meta.sentStats);
    h += '<div class="stat-delta-row"><b>' + (r.isLordsSim ? 'Stats sent to BattleSimDll' : 'Stats used by Legacy JS') + ':</b> ' +
      E.SOLDIERS.map(function (ty) {
        var bStr = baseEff[ty].atk.toFixed(1) + '/' + baseEff[ty].def.toFixed(1) + '/' + baseEff[ty].hp.toFixed(1);
        var sStr = sentEff[ty].atk.toFixed(1) + '/' + sentEff[ty].def.toFixed(1) + '/' + sentEff[ty].hp.toFixed(1);
        return '<span class="dot ' + ty + '"></span>' + SHORT[ty] + ' ' + (bStr === sStr ? ('<b>' + sStr + '</b>') : (bStr + ' → <b>' + sStr + '</b>'));
      }).join(' · ') + ' <span class="muted">(ATK/DEF/HP %)</span></div>';
    if (r.isLordsSim) {
      var defH = (meta.opts && meta.opts.defender && meta.opts.defender.heroes) || [];
      var defHNote = defH.length
        ? ('Defender heroes sent: ' + defH.map(defenderHeroLabel).join(', ') + '.')
        : 'No defender heroes entered (add them under BattleSimDll extras if the defender has wall/garrison heroes).';
      h += '<div class="audit-note">IGG BattleSimDll adds deployed hero battle skills on the server. ' + esc(defHNote) + '</div>';
      var unrec = [];
      if (meta.opts && meta.opts.attacker && meta.opts.attacker.unrecognizedFamiliars && meta.opts.attacker.unrecognizedFamiliars.length) {
        unrec.push('Attacker familiars: ' + meta.opts.attacker.unrecognizedFamiliars.join(', '));
      }
      if (meta.opts && meta.opts.defender && meta.opts.defender.unrecognizedHeroes && meta.opts.defender.unrecognizedHeroes.length) {
        unrec.push('Defender heroes: ' + meta.opts.defender.unrecognizedHeroes.join(', '));
      }
      if (meta.opts && meta.opts.defender && meta.opts.defender.unrecognizedFamiliars && meta.opts.defender.unrecognizedFamiliars.length) {
        unrec.push('Defender familiars: ' + meta.opts.defender.unrecognizedFamiliars.join(', '));
      }
      if (unrec.length) {
        h += '<div class="audit-warn" style="margin-top:6px">⚠ Unrecognized name(s) were not sent to BattleSimDll — check spelling: ' + esc(unrec.join(' · ')) + '</div>';
      }
      var ign = [];
      if (meta.opts && meta.opts.attacker && meta.opts.attacker.ignoredFamiliars && meta.opts.attacker.ignoredFamiliars.length) ign.push('Attacker familiars: ' + meta.opts.attacker.ignoredFamiliars.join(', '));
      if (meta.opts && meta.opts.defender && meta.opts.defender.ignoredHeroes && meta.opts.defender.ignoredHeroes.length) ign.push('Defender heroes: ' + meta.opts.defender.ignoredHeroes.join(', '));
      if (meta.opts && meta.opts.defender && meta.opts.defender.ignoredFamiliars && meta.opts.defender.ignoredFamiliars.length) ign.push('Defender familiars: ' + meta.opts.defender.ignoredFamiliars.join(', '));
      if (ign.length) {
        h += '<div class="audit-warn" style="margin-top:6px">⚠ Only 5 are sent to BattleSimDll. Not sent: ' + esc(ign.join(' · ')) + '</div>';
      }
    }
    var missingSelected = meta.heroes.filter(function (x) { return x.armState === 'missing'; });
    if (missingSelected.length) {
      h += '<div class="audit-warn" style="margin-top:6px">⚠ ' + missingSelected.length + ' selected hero' + (missingSelected.length === 1 ? '' : 'es') + ' had no saved Armament (' + esc(missingSelected.map(function (x) { return x.name; }).join(', ')) + '), so 0% Armament bonus was added for them.</div>';
    }
    var g0Selected = meta.heroes.filter(function (x) { return x.originalGrade === 0; });
    if (g0Selected.length) {
      h += '<div class="audit-warn" style="margin-top:6px">⚠ Grade 0 was saved for ' + esc(g0Selected.map(function (x) { return x.name; }).join(', ')) + '. BattleSimDll scores grade 0 like Common, so ranking uses Common skill values until the real grade is scanned. Gold heroes would be understated.</div>';
    }
    if (r.isLordsSim && hasArm) {
      if (meta.compareWithoutArmaments) {
        var cmp = meta.compareWithoutArmaments;
        var defDelta = r.defender.losses.total - cmp.defender.losses.total;
        var attDelta = r.attacker.losses.total - cmp.attacker.losses.total;
        h += '<div class="arm-compare-box"><b>⚖ Armament Impact (same BattleSimDll fight, same 5 heroes &amp; seed, with vs without Armaments):</b>';
        h += '<div class="arm-compare-grid">';
        h += '<div class="arm-compare-cell"><div class="l">Defender losses</div><div class="n">' + fmt(cmp.defender.losses.total) + ' → ' + fmt(r.defender.losses.total) + ' (' + (defDelta >= 0 ? '+' : '') + fmt(defDelta) + ')</div></div>';
        h += '<div class="arm-compare-cell"><div class="l">Attacker losses</div><div class="n">' + fmt(cmp.attacker.losses.total) + ' → ' + fmt(r.attacker.losses.total) + ' (' + (attDelta >= 0 ? '+' : '') + fmt(attDelta) + ')</div></div>';
        h += '<div class="arm-compare-cell"><div class="l">Verdict</div><div class="n">' + esc(cmp.verdict) + ' → ' + esc(r.verdict) + '</div></div>';
        h += '</div></div>';
      } else {
        h += '<div class="row wrap" style="margin-top:8px"><button type="button" class="btn sm" id="btn-compare-no-arm">⚖ Compare without Armaments (re-runs BattleSimDll)</button></div>';
      }
    }
    h += '</div>';
    return h;
  }

  function familiarLabel(f) {
    var level = f && (f.n != null ? f.n : f.level);
    return f.name + (level != null && Number(level) !== 10 ? (' L' + level) : '');
  }
  function defenderHeroLabel(x) {
    var grade = x && x.grade != null ? x.grade : 5;
    var rank = x && x.rank != null ? x.rank : 8;
    return x.name + ' G' + grade + (Number(rank) !== 8 ? (' rank ' + rank) : '');
  }
  function renderResults(r, input, meta) {
    meta = meta || lastRunMeta;
    var el = $('#results'); el.classList.remove('hidden');
    var inf = r.defender.infirmary;
    var cBadge = r.counter.label === 'Counter Advantage' ? 'good' : r.counter.label === 'Countered' ? 'bad' : r.counter.label === 'Mixed Front' ? 'warn' : 'neu';
    var legacyMode = (!r.isLordsSim && meta && meta.mode) ? meta.mode : null;
    var engineLabel = r.isLordsSim ? ('IGG BattleSimDll · ' + esc(modeLabel(r.mode)) + ' · seed ' + r.seed + (r.elapsedMs != null ? ' · ' + r.elapsedMs + ' ms' : '')) : ('Legacy JS Estimate v' + esc(r.version) + ' (not IGG)' + (legacyMode && legacyMode !== 'campo' ? ' · ' + (legacyMode === 'castillo' ? 'Castle' : 'Wonder') + ' not applied' : ''));
    var h = '<div class="verdict ' + verdictClass(r) + '"><div class="muted small"><span class="badge ' + (r.isLordsSim ? 'engine' : 'warn') + '" style="margin-right:6px">' + engineLabel + '</span>' + (r.winner === 'attacker' ? 'Attacker wins' : 'Defender holds') + ' · ' + r.roundsFought + (r.isLordsSim ? ' steps' : ' waves') + '</div><div class="v">' + esc(r.verdict) + '</div><div class="small">' + esc(r.verdictDetail) + '</div><div class="badges">';
    h += '<span class="badge ' + cBadge + '">' + esc(r.counter.label) + ': ' + TN[r.counter.mainType] + ' vs ' + r.counter.defenderFront.map(function (t) { return TN[t]; }).join('+') + ' front</span>';
    if (r.walkbackRisk) h += '<span class="badge warn">⚠ Costly win: attacker −' + pct(r.attacker.lossPct) + '</span>';
    if (inf.overflow) h += '<span class="badge bad">🏥 Infirmary overflow</span>'; else h += '<span class="badge good">🏥 ' + fmt(inf.bedsLeftAfter) + ' beds left</span>';
    if (r.wall) {
      var trapsStart = (r.wall.trapsStart || []).reduce(function (a, b) { return a + b; }, 0);
      var trapsEnd = (r.wall.trapsEnd || []).reduce(function (a, b) { return a + b; }, 0);
      h += '<span class="badge neu">🧱 Wall HP: ' + fmt(r.wall.startHp || 0) + ' → ' + fmt(r.wall.endHp || 0) + (trapsStart ? (' · Traps lost: ' + fmt(Math.max(0, trapsStart - trapsEnd))) : '') + '</span>';
    }
    if (r.clampedTroops && r.clampedTroops.length) {
      var cTxt = r.clampedTroops.map(function (c) { return (c.side === 'attacker' ? 'Atk' : 'Def') + ' T' + c.tier + ' ' + SHORT[c.type] + ' (' + compact(c.requested) + ' → 20M)'; }).join(', ');
      h += '<span class="badge warn">⚠ BattleSimDll 20M/cell cap: ' + esc(cTxt) + '</span>';
    }
    if (r.clampedTraps && r.clampedTraps.length) {
      var tTxt = r.clampedTraps.map(function (c) { return 'T' + c.tier + ' traps' + (c.slot != null ? ' slot ' + c.slot : '') + ' (' + compact(c.requested) + ' → ' + compact(c.sent) + ')'; }).join(', ');
      h += '<span class="badge warn">⚠ BattleSimDll 20M/trap-slot cap: ' + esc(tTxt) + '</span>';
    }
    h += '</div></div>';
    var sp = splitPercents(r.params.attackerWoundedPct);
    h += '<div class="kpis"><div class="kpi green"><div class="l">Attacker wounded</div><div class="n">' + compact(r.attacker.wounded) + '</div><div class="small muted">estimate · ' + sp.wounded + '% of attacker losses</div></div>';
    h += '<div class="kpi red"><div class="l">Attacker dead</div><div class="n">' + compact(r.attacker.dead) + '</div><div class="small muted">estimate · ' + sp.dead + '% of attacker losses</div></div>';
    h += '<div class="kpi green"><div class="l">Def wounded</div><div class="n">' + compact(inf.woundedTotal) + '</div><div class="small muted">' + fmt(inf.openBeds) + ' open beds</div></div>';
    h += '<div class="kpi red"><div class="l">Def reds (dead)</div><div class="n">' + compact(inf.deadTotal) + '</div><div class="small muted">' + (inf.deadTotal > 0 ? 'overflow past infirmary' : 'no overflow: all defender losses fit in the infirmary') + '</div></div>';
    h += '<div class="kpi"><div class="l">Attacker losses</div><div class="n">' + compact(r.attacker.losses.total) + '</div><div class="small muted">' + pct(r.attacker.lossPct) + ' of ' + compact(r.attacker.start) + '</div></div>';
    h += '<div class="kpi"><div class="l">Defender losses</div><div class="n">' + compact(r.defender.losses.total) + '</div><div class="small muted">' + pct(r.defender.lossPct) + ' of ' + compact(r.defender.start) + '</div></div></div>';
    h += renderResultArmamentsHtml(r, meta);
    if (r.mode === 'wonder') {
      h += '<p class="estimate">Wonder fight: BattleSimDll returns total losses per tier. Wonder fights have 0% Sanctuary. The attacker wounded/dead numbers above still use the <b>' + esc(sp.label) + '</b> estimate, because no attacker infirmary capacity is entered. Adjust Attacker losses wounded (%) in Model Assumptions if a Wonder report shows a different split.</p>';
    } else {
      h += '<p class="estimate">Attacker wounded and dead use a <b>' + esc(sp.label) + '</b> estimate calibrated to Nerf\'s rally reports. This is not IGG\'s exact hidden server formula. Wonder vs Castle rallies can differ — adjust Attacker losses wounded (%) in Model Assumptions.</p>';
    }
    h += '<div class="row wrap"><button class="btn" id="btn-png">🖼 Result card PNG</button><button class="btn" id="btn-copy">📋 Copy for Discord</button><button class="btn" id="btn-log">📓 Log real report</button></div>';
    if (r.isLordsSim) {
      h += '<h3>Swap defender formation (re-runs BattleSimDll)</h3><div class="sweep">' + E.FORMATION_KEYS.map(function (fk) {
        return '<button class="sw' + (fk === input.defender.formation ? ' cur' : '') + '" data-sweep="defender" data-fk="' + fk + '"><div class="t">' + esc(E.FORMATIONS[fk].name) + '</div><div class="s">Click to simulate</div></button>';
      }).join('') + '</div>';
      h += '<h3 style="margin-top:12px">Swap attacker formation (re-runs BattleSimDll)</h3><div class="sweep">' + E.FORMATION_KEYS.map(function (fk) {
        return '<button class="sw' + (fk === input.attacker.formation ? ' cur' : '') + '" data-sweep="attacker" data-fk="' + fk + '"><div class="t">' + esc(E.FORMATIONS[fk].name) + '</div><div class="s">Click to simulate</div></button>';
      }).join('') + '</div>';
    } else {
      h += '<h3>Swap defender formation (1 tap re-run)</h3>' + sweepHtml(E.sweepFormations(input, 'defender'), 'defender', input.defender.formation);
      h += '<h3 style="margin-top:12px">Swap attacker formation</h3>' + sweepHtml(E.sweepFormations(input, 'attacker'), 'attacker', input.attacker.formation);
    }
    var attSplit = r.attacker.casualtySplit;
    h += '<details class="sub" open><summary>Attacker losses by tier (' + compact(r.attacker.wounded) + ' wounded / ' + compact(r.attacker.dead) + ' dead, estimate)</summary>' + lossTable(r.attacker.losses);
    if (attSplit) {
      h += '<h4 style="margin-top:8px">Wounded (estimate)</h4>' + lossTable(withTotal(attSplit.wounded));
      h += '<h4 style="margin-top:8px">Dead (estimate)</h4>' + lossTable(withTotal(attSplit.dead));
    }
    h += '</details>';
    h += '<details class="sub" open><summary>Defender losses by tier</summary>' + lossTable(r.defender.losses) + '<h4 style="margin-top:8px">Wounded (infirmary)</h4>' + lossTable(withTotal(inf.wounded)) + '<h4 style="margin-top:8px">Reds (dead)</h4>' + lossTable(withTotal(inf.dead)) + '</details>';
    if (r.isLordsSim) {
      h += '<details class="sub"><summary>BattleSimDll step-by-step trace (' + r.log.length + ' points)</summary><div class="tablewrap"><table class="ltable"><thead><tr><th>Step</th><th>Phase</th><th>Atk cum. lost</th><th>Def cum. lost</th><th>Atk left</th><th>Def left</th></tr></thead><tbody>' +
        r.log.map(function (l) { return '<tr><td>' + l.round + '</td><td>' + esc(l.stage != null ? String(l.stage) : '—') + '</td><td>' + compact(l.attackerKilled) + '</td><td>' + compact(l.defenderKilled) + '</td><td>' + compact(l.attackerAlive) + '</td><td>' + compact(l.defenderAlive) + '</td></tr>'; }).join('') +
        '</tbody></table></div></details>';
    } else {
      h += '<details class="sub"><summary>Wave-by-wave log</summary><div class="tablewrap"><table class="ltable"><thead><tr><th>Wave</th><th>Atk hits</th><th>Def killed</th><th>Def hits</th><th>Atk killed</th><th>Atk left</th><th>Def left</th></tr></thead><tbody>' +
        r.log.map(function (l) { return '<tr><td>' + l.round + '</td><td>' + l.attackerHits.map(function (t) { return SHORT[t]; }).join('+') + '</td><td>' + compact(l.defenderKilled) + '</td><td>' + l.defenderHits.map(function (t) { return SHORT[t]; }).join('+') + '</td><td>' + compact(l.attackerKilled) + '</td><td>' + compact(l.attackerAlive) + '</td><td>' + compact(l.defenderAlive) + '</td></tr>'; }).join('') +
        '</tbody></table></div></details>';
    }
    if (!r.isLordsSim && legacyMode && legacyMode !== 'campo') {
      h += '<p class="estimate" id="legacy-mode-note">' + (legacyMode === 'castillo' ? 'Castle' : 'Wonder') + ' is still selected, but the Legacy JS estimate does not use battle mode, the wall, or traps. This result is a field-style estimate. Switch to IGG BattleSimDll to simulate ' + (legacyMode === 'castillo' ? 'Castle' : 'Wonder') + '.</p>';
    }
    if (r.isLordsSim) {
      h += '<p class="muted small">Powered by IGG <b>BattleSimDll.dll</b> (LordsSim). Total losses come directly from the DLL; wounded/dead split and infirmary overflow are OnlyLords UI estimates. Known limits: troop damage/damage-reduction = 0, hero ultra skill not wired, castle level = 25.</p>';
    } else {
      h += '<p class="muted small">Legacy JS Model v' + r.version + ' approximation — not IGG\'s formula. Switch to IGG BattleSimDll above for the real engine.</p>';
    }
    el.innerHTML = h;
  }
  function withTotal(t) { var c = clone(t); c.total = 0; TYPES.forEach(function (ty) { TIERS.forEach(function (ti) { c.total += c[ty][ti]; }); }); return c; }

  $('#results').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sweep) {
      state[b.dataset.sweep].formation = b.dataset.fk; renderSide(b.dataset.sweep); save(); run(false); toast((b.dataset.sweep === 'defender' ? 'Defender' : 'Attacker') + ': ' + E.FORMATIONS[b.dataset.fk].name);
    } else if (b.id === 'btn-png') exportPng();
    else if (b.id === 'btn-copy') copySummary();
    else if (b.id === 'btn-log') openLogDialog();
    else if (b.id === 'btn-retry-dll') run(false);
    else if (b.id === 'btn-run-legacy') runLegacy(false);
    else if (b.id === 'btn-compare-no-arm') runCompareWithoutArmaments();
  });

  function summaryText(r, input) {
    var inf = r.defender.infirmary;
    var copyLegacyMode = (!r.isLordsSim && lastRunMeta && lastRunMeta.mode) ? lastRunMeta.mode : null;
    // Show the mode names from the Battle mode menu (Field, Castle, Wonder), not the internal keys campo/castillo.
    var modeTag = r.isLordsSim ? (' [' + modeLabel(r.mode) + ']') : (copyLegacyMode && copyLegacyMode !== 'campo' ? (' [legacy estimate, ' + modeLabel(copyLegacyMode) + ' not applied]') : '');
    var wallLine = '';
    if (r.wall) {
      var wTrapsStart = (r.wall.trapsStart || []).reduce(function (a, b) { return a + b; }, 0);
      var wTrapsEnd = (r.wall.trapsEnd || []).reduce(function (a, b) { return a + b; }, 0);
      wallLine = 'Wall HP: ' + fmt(r.wall.startHp || 0) + ' → ' + fmt(r.wall.endHp || 0) + (wTrapsStart ? (' · Traps lost: ' + fmt(Math.max(0, wTrapsStart - wTrapsEnd)) + '/' + fmt(wTrapsStart)) : '') + '\n';
    }
    var clampLine = (r.clampedTroops && r.clampedTroops.length) ? ('⚠ 20M/cell cap applied: ' + r.clampedTroops.map(function (c) { return (c.side === 'attacker' ? 'Atk' : 'Def') + ' T' + c.tier + ' ' + SHORT[c.type] + ' (' + compact(c.requested) + '→20M)'; }).join(', ') + '\n') : '';
    if (r.clampedTraps && r.clampedTraps.length) clampLine += '⚠ 20M/trap-slot cap applied: ' + r.clampedTraps.map(function (c) { return 'T' + c.tier + ' traps (' + compact(c.requested) + '→' + compact(c.sent) + ')'; }).join(', ') + '\n';
    return '**OnlyLords Sim**' + modeTag + ' — ' + r.verdict + '\n' +
      'Attacker: ' + compact(r.attacker.start) + ' in ' + E.FORMATIONS[input.attacker.formation].name + ' → loses ' + compact(r.attacker.losses.total) + ' (' + pct(r.attacker.lossPct) + '), est. ' + compact(r.attacker.wounded) + ' wounded / ' + compact(r.attacker.dead) + ' dead (' + splitPercents(r.params.attackerWoundedPct).label + ')\n' +
      'Defender: ' + compact(r.defender.start) + ' in ' + E.FORMATIONS[input.defender.formation].name + ' → loses ' + compact(r.defender.losses.total) + ' (' + pct(r.defender.lossPct) + ')\n' +
      'Infirmary: ' + compact(inf.woundedTotal) + ' wounded · ' + compact(inf.deadTotal) + ' reds\n' + wallLine + clampLine +
      r.counter.label + ': ' + TN[r.counter.mainType] + ' vs ' + r.counter.defenderFront.map(function (t) { return TN[t]; }).join('+') + ' front\n' +
      (lastRunMeta && lastRunMeta.heroes && lastRunMeta.heroes.length
        ? ('Attacker heroes: ' + lastRunMeta.heroes.map(function (h) { return h.name; }).join(', ') +
          (lastRunMeta.armamentSummary ? (' | Armaments: ' + lastRunMeta.armamentSummary) : ' | Armaments: 0% rally combat') + '\n')
        : '') +
      (lastRunMeta && lastRunMeta.opts && lastRunMeta.opts.defender && lastRunMeta.opts.defender.heroes && lastRunMeta.opts.defender.heroes.length
        ? ('Defender heroes: ' + lastRunMeta.opts.defender.heroes.map(defenderHeroLabel).join(', ') + '\n')
        : '') +
      (lastRunMeta && lastRunMeta.opts && ((lastRunMeta.opts.attacker && lastRunMeta.opts.attacker.familiars && lastRunMeta.opts.attacker.familiars.length) || (lastRunMeta.opts.defender && lastRunMeta.opts.defender.familiars && lastRunMeta.opts.defender.familiars.length))
        ? ('Familiars: ' +
          ((lastRunMeta.opts.attacker && lastRunMeta.opts.attacker.familiars && lastRunMeta.opts.attacker.familiars.length) ? ('Atk ' + lastRunMeta.opts.attacker.familiars.map(familiarLabel).join(', ')) : 'Atk none') +
          ' | ' +
          ((lastRunMeta.opts.defender && lastRunMeta.opts.defender.familiars && lastRunMeta.opts.defender.familiars.length) ? ('Def ' + lastRunMeta.opts.defender.familiars.map(familiarLabel).join(', ')) : 'Def none') + '\n')
        : '') +
      (function () {
        // The results panel warns about unrecognized or over-five familiar and defender hero names,
        // but the Discord copy left them out, so a shared copy looked as if every typed name was sent.
        if (!r.isLordsSim || !lastRunMeta || !lastRunMeta.opts) return '';
        var o = lastRunMeta.opts, unrec = [], ign = [];
        if (o.attacker && o.attacker.unrecognizedFamiliars && o.attacker.unrecognizedFamiliars.length) unrec.push('Attacker familiars: ' + o.attacker.unrecognizedFamiliars.join(', '));
        if (o.defender && o.defender.unrecognizedHeroes && o.defender.unrecognizedHeroes.length) unrec.push('Defender heroes: ' + o.defender.unrecognizedHeroes.join(', '));
        if (o.defender && o.defender.unrecognizedFamiliars && o.defender.unrecognizedFamiliars.length) unrec.push('Defender familiars: ' + o.defender.unrecognizedFamiliars.join(', '));
        if (o.attacker && o.attacker.ignoredFamiliars && o.attacker.ignoredFamiliars.length) ign.push('Attacker familiars: ' + o.attacker.ignoredFamiliars.join(', '));
        if (o.defender && o.defender.ignoredHeroes && o.defender.ignoredHeroes.length) ign.push('Defender heroes: ' + o.defender.ignoredHeroes.join(', '));
        if (o.defender && o.defender.ignoredFamiliars && o.defender.ignoredFamiliars.length) ign.push('Defender familiars: ' + o.defender.ignoredFamiliars.join(', '));
        return (unrec.length ? '⚠ Unrecognized name(s) not sent: ' + unrec.join(' · ') + '\n' : '') + (ign.length ? '⚠ Only 5 are sent. Not sent: ' + ign.join(' · ') + '\n' : '');
      })() +
      (r.isLordsSim
        ? '_IGG BattleSimDll (LordsSim). Total losses from the DLL; attacker wounded/dead is an OnlyLords estimate._'
        : '_Legacy JS Model v' + r.version + ' approximation (not IGG). Attacker wounded/dead is an estimate calibrated to rally reports._');
  }
  function copySummary() {
    var txt = summaryText(lastResult, lastInput);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast('Copied — paste in Discord'); }, function () { prompt('Copy this:', txt); });
    else prompt('Copy this:', txt);
  }

  // ---------- PNG result card ----------
  function drawCard(r, input) {
    var W = 1080, H = 1080, c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#141821'); bg.addColorStop(1, '#0b0d12'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#5a4520'; g.lineWidth = 6; g.strokeRect(18, 18, W - 36, H - 36);
    function text(t, x, y, size, color, weight, align) { g.font = (weight || 600) + ' ' + size + 'px system-ui, -apple-system, Segoe UI, Roboto, sans-serif'; g.fillStyle = color; g.textAlign = align || 'left'; g.fillText(t, x, y); }
    text('OnlyLords', 60, 100, 56, '#e3b35a', 800);
    text("Nerf'd Warbook · Rally Simulator", 60, 145, 28, '#8d96ab', 500);
    var vc = r.verdict === 'BURN' ? '#ef5a5a' : r.winner === 'attacker' ? '#ffb38a' : '#9fd0ff';
    g.fillStyle = r.winner === 'attacker' ? '#2b1a12' : '#121d2b'; g.fillRect(60, 185, W - 120, 190);
    var pngLegacyMode = (!r.isLordsSim && lastRunMeta && lastRunMeta.mode && lastRunMeta.mode !== 'campo') ? lastRunMeta.mode : null;
    var modeHdr = r.isLordsSim ? (r.mode === 'wonder' ? 'WONDER BATTLE' : r.mode === 'castillo' ? 'CASTLE BATTLE' : 'FIELD BATTLE') : (pngLegacyMode ? ('LEGACY ESTIMATE · ' + (pngLegacyMode === 'castillo' ? 'CASTLE' : 'WONDER') + ' NOT APPLIED') : 'LEGACY ESTIMATE');
    var subHdr = (r.verdict === 'DEFENDER HOLDS' || r.verdict === 'ATTACKER WINS') ? modeHdr : (modeHdr + ' · ' + (r.winner === 'attacker' ? 'ATTACKER WINS' : 'DEFENDER HOLDS'));
    text(subHdr, W / 2, 235, 28, '#8d96ab', 700, 'center');
    text(r.verdict, W / 2, 320, r.verdict.length > 10 ? 64 : 84, vc, 900, 'center');
    text(r.counter.label + ' · ' + TN[r.counter.mainType] + ' vs ' + r.counter.defenderFront.map(function (t) { return TN[t]; }).join('+') + ' front', W / 2, 360, 26, r.counter.label === 'Counter Advantage' ? '#45c486' : r.counter.label === 'Countered' ? '#ef5a5a' : '#f0a03c', 700, 'center');
    function block(x, title, color, start, form, lossTotal, lossPct, lines) {
      g.fillStyle = '#1b2030'; g.fillRect(x, 410, 450, 380);
      text(title, x + 24, 460, 34, color, 800);
      text(compact(start) + ' troops', x + 24, 505, 28, '#e8ebf2', 700);
      text(form, x + 24, 545, 24, '#8d96ab', 500);
      text('Losses', x + 24, 605, 22, '#8d96ab', 600);
      text(compact(lossTotal) + '  (' + pct(lossPct) + ')', x + 24, 650, 42, '#e8ebf2', 800);
      lines.forEach(function (l, i) { text(l[0], x + 24, 705 + i * 40, 26, l[1], 700); });
    }
    var inf = r.defender.infirmary;
    block(60, 'Attacker', '#ffb38a', r.attacker.start, E.FORMATIONS[input.attacker.formation].name, r.attacker.losses.total, r.attacker.lossPct, [[compact(r.attacker.wounded) + ' wounded · ' + compact(r.attacker.dead) + ' dead (est.)', '#8d96ab']]);
    block(570, '🛡 Defender', '#9fd0ff', r.defender.start, E.FORMATIONS[input.defender.formation].name, r.defender.losses.total, r.defender.lossPct, [['🏥 ' + compact(inf.woundedTotal) + ' wounded', '#45c486'], ['☠ ' + compact(inf.deadTotal) + ' reds (dead)', '#ef5a5a']]);
    // per type loss bars
    var types = ['inf', 'rng', 'cav', 'siege'], cols = { inf: '#5aa8ef', rng: '#45c486', cav: '#ef7a5a', siege: '#b18cf0' };
    text('Losses by type', 60, 845, 24, '#8d96ab', 600);
    // Fixed 245px columns overlapped when a type loss reached millions ("Cav A 107k / D 2.03M" ran into "Siege").
    var typeLabels = types.map(function (ty) {
      var a = E.typeTotal(r.attacker.losses, ty), d = E.typeTotal(r.defender.losses, ty);
      return SHORT[ty] + '  A ' + compact(a) + ' / D ' + compact(d);
    });
    var typeSize = 22;
    function typeRowWidth(size) {
      g.font = '600 ' + size + 'px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      return typeLabels.reduce(function (sum, t) { return sum + 22 + g.measureText(t).width + 28; }, 0) - 28;
    }
    while (typeSize > 14 && typeRowWidth(typeSize) > W - 120) typeSize -= 1;
    var typeX = 60;
    types.forEach(function (ty, i) {
      g.fillStyle = cols[ty]; g.fillRect(typeX, 862, 14, 14);
      text(typeLabels[i], typeX + 22, 877, typeSize, '#e8ebf2', 600);
      g.font = '600 ' + typeSize + 'px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      typeX += 22 + g.measureText(typeLabels[i]).width + 28;
    });
    var cardHasClamp = !!((r.clampedTroops && r.clampedTroops.length) || (r.clampedTraps && r.clampedTraps.length));
    if (r.wall) {
      var pTrapsStart = (r.wall.trapsStart || []).reduce(function (a, b) { return a + b; }, 0);
      var pTrapsEnd = (r.wall.trapsEnd || []).reduce(function (a, b) { return a + b; }, 0);
      var pWallTxt = 'Wall HP: ' + fmt(r.wall.startHp || 0) + ' → ' + fmt(r.wall.endHp || 0) + (pTrapsStart ? (' · Traps lost: ' + fmt(Math.max(0, pTrapsStart - pTrapsEnd))) : '');
      text(pWallTxt, W / 2, cardHasClamp ? 906 : 922, 22, '#d8c28a', 600, 'center');
    }
    // The results panel and Discord copy warn when BattleSimDll capped a troop cell or trap slot,
    // but the PNG card did not, so a shared card could show capped numbers as if they were entered.
    var cardClamps = [];
    var cardClampLines = 0;
    if (r.clampedTroops && r.clampedTroops.length) cardClamps.push('20M/cell cap: ' + r.clampedTroops.map(function (c) { return (c.side === 'attacker' ? 'Atk' : 'Def') + ' T' + c.tier + ' ' + SHORT[c.type] + ' (' + compact(c.requested) + '→20M)'; }).join(', '));
    if (r.clampedTraps && r.clampedTraps.length) cardClamps.push('20M/trap-slot cap: ' + r.clampedTraps.map(function (c) { return 'T' + c.tier + ' traps' + (c.slot != null ? ' slot ' + c.slot : '') + ' (' + compact(c.requested) + '→' + compact(c.sent) + ')'; }).join(', '));
    if (cardClamps.length) {
      var clampTxt = '⚠ ' + cardClamps.join(' · ');
      var clampSize = 20;
      var clampMaxW = W - 120;
      g.font = '700 ' + clampSize + 'px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      while (clampSize > 12 && g.measureText(clampTxt).width > clampMaxW) { clampSize -= 1; g.font = '700 ' + clampSize + 'px system-ui, -apple-system, Segoe UI, Roboto, sans-serif'; }
      // At 12px a long cap list still ran off both edges of the card, hiding which cells were capped.
      var clampLines = [clampTxt];
      if (g.measureText(clampTxt).width > clampMaxW) {
        clampLines = [];
        var clampParts = clampTxt.split(', ');
        var clampCur = '';
        clampParts.forEach(function (part, idx) {
          var piece = idx < clampParts.length - 1 ? part + ',' : part;
          var trial = clampCur ? clampCur + ' ' + piece : piece;
          if (clampCur && g.measureText(trial).width > clampMaxW) { clampLines.push(clampCur); clampCur = piece; }
          else clampCur = trial;
        });
        if (clampCur) clampLines.push(clampCur);
      }
      var clampStep = clampSize + 3;
      var clampBase = r.wall ? 928 : 912;
      clampLines.forEach(function (line, i) {
        text(line, W / 2, clampBase + i * clampStep, clampSize, '#f0a03c', 700, 'center');
      });
      cardClampLines = clampLines.length;
    }
    var footShift = cardClampLines > 1 ? (cardClampLines - 1) * 15 : 0;
    text(r.isLordsSim ? 'IGG BattleSimDll — total losses from the DLL; wounded/dead split is an estimate.' : 'Legacy JS Model v' + r.version + ' — estimate, not IGG\'s formula.', W / 2, (cardHasClamp ? 966 : 960) + footShift, 22, '#8d96ab', 500, 'center');
    text('epicnerf.github.io/Onlylords-site', W / 2, (cardHasClamp ? 1002 : 1000) + footShift, 24, '#e3b35a', 700, 'center');
    return c;
  }
  function exportPng() {
    var c = drawCard(lastResult, lastInput);
    c.toBlob(function (blob) {
      var name = 'onlylords-' + lastResult.verdict.toLowerCase().replace(/[^a-z]+/g, '-') + '-' + Date.now() + '.png';
      try {
        var file = new File([blob], name, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: 'OnlyLords result' }).catch(function () { download(name, blob); }); return; }
      } catch (e) { /* File constructor missing: fall back */ }
      download(name, blob); toast('PNG saved');
    }, 'image/png');
  }

  function loggedBaseAttackerStats(en) {
    if (en.simMeta && en.simMeta.baseStats) return clone(en.simMeta.baseStats);
    var sent = clone(en.input.attacker.stats);
    var rally = en.simMeta && en.simMeta.rally;
    if (!rally || !H || typeof H.lineupHeroes !== 'function' || typeof H.lineupBonuses !== 'function') return sent;
    var heroes = H.lineupHeroes(rally.roster || [], rally.lineup || []);
    if (!heroes.length) return sent;
    var legacy = en.simMeta.engine === 'legacy';
    var bonuses = H.lineupBonuses(heroes, legacy
      ? { includeHeroSkills: !!rally.includeHeroSkills && !rally.boostInfoIncludesHeroSkills, boostInfoIncludesHeroSkills: !!rally.boostInfoIncludesHeroSkills }
      : { includeHeroSkills: false, boostInfoIncludesHeroSkills: false });
    function sub(obj, b) {
      if (!obj) return;
      ['atk', 'def', 'hp'].forEach(function (k) { if (obj[k] != null) obj[k] = Number(obj[k]) - Number((b && b[k]) || 0); });
    }
    sub(sent.army, bonuses && bonuses.army);
    if (sent.typed) ['inf', 'rng', 'cav', 'siege'].forEach(function (ty) { sub(sent.typed[ty], bonuses && bonuses.typed && bonuses.typed[ty]); });
    return sent;
  }
  // ---------- calibration ----------
  // Damaged calibration storage (not a list, null or text entries, reports without saved armies,
  // text or negative actual losses) threw when the Calibration tab opened, or showed "Def −-3".
  function calib() {
    var raw = lsGet(CALIB_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (x) {
      return x && typeof x === 'object' && x.id && x.input && x.input.attacker && x.input.attacker.troops && x.input.defender && x.input.defender.troops;
    }).map(function (x) {
      if (!x.actual || typeof x.actual !== 'object') return x;
      var a = x.actual, bad = false;
      ['attLoss', 'defLoss', 'defWounded', 'defDead'].forEach(function (k) {
        if (a[k] != null && (typeof a[k] !== 'number' || !isFinite(a[k]) || a[k] < 0)) bad = true;
      });
      if (!bad) return x;
      var c = clone(x);
      ['attLoss', 'defLoss', 'defWounded', 'defDead'].forEach(function (k) {
        if (c.actual[k] != null && (typeof c.actual[k] !== 'number' || !isFinite(c.actual[k]) || c.actual[k] < 0)) c.actual[k] = null;
      });
      return c;
    });
  }
  function setCalib(v) { lsSet(CALIB_KEY, v); }
  function openLogDialog() {
    var d = $('#log-dialog'); $('#log-form').reset();
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  $('#log-dialog').addEventListener('close', function () {
    var d = $('#log-dialog'); if (d.returnValue !== 'save' || !lastResult) return;
    var f = new FormData($('#log-form'));
    function n(k) { var v = String(f.get(k) || '').trim(); if (v === '' || !isNumericEntry(v)) return null; var x = parseNum(v); return x < 0 ? null : x; }
    var entries = calib();
    entries.unshift({
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(), label: String(f.get('label') || '').trim() || 'Untitled report', notes: String(f.get('notes') || ''),
      input: lastInput,
      simMeta: { engine: lastResult.isLordsSim ? 'lordssim' : 'legacy', mode: lastResult.mode || state.battleMode || 'campo', seed: lastResult.seed || state.battleSeed || 1, extras: clone(state.extras), rally: clone(state.rally), baseStats: clone(state.attacker.stats) },
      predicted: { modelVersion: lastResult.version, isLordsSim: !!lastResult.isLordsSim, mode: lastResult.mode || '', winner: lastResult.winner, verdict: lastResult.verdict, attLoss: lastResult.attacker.losses.total, attWounded: lastResult.attacker.wounded, attDead: lastResult.attacker.dead, attWoundedPct: lastResult.params.attackerWoundedPct, defLoss: lastResult.defender.losses.total, defWounded: lastResult.defender.infirmary.woundedTotal, defDead: lastResult.defender.infirmary.deadTotal },
      actual: { winner: String(f.get('actualWinner') || '') || null, attLoss: n('actualAttLoss'), defLoss: n('actualDefLoss'), defWounded: n('actualDefWounded'), defDead: n('actualDefDead') }
    });
    setCalib(entries); toast('Logged to calibration');
  });
  function errPct(pred, act) { if (act == null || act === 0) return null; return Math.abs(pred - act) / act * 100; }
  function scoreEntries(entries, params) {
    var n = 0, wins = 0, attErr = [], defErr = [];
    var rows = entries.map(function (e) {
      var pred;
      var usedSavedDll = !params && e.predicted && (e.predicted.isLordsSim || e.predicted.modelVersion === 'BattleSimDll');
      if (usedSavedDll) {
        pred = { winner: e.predicted.winner, verdict: e.predicted.verdict, attLoss: e.predicted.attLoss, defLoss: e.predicted.defLoss, defDead: e.predicted.defDead, engine: 'BattleSimDll' };
      } else {
        var inp = clone(e.input); if (params) inp.params = clone(params);
        var r = E.simulate(inp);
        pred = { winner: r.winner, verdict: r.verdict, attLoss: r.attacker.losses.total, defLoss: r.defender.losses.total, defDead: r.defender.infirmary.deadTotal, engine: 'Legacy JS' };
      }
      var a = e.actual || {};
      if (a.winner) { n++; if (a.winner === pred.winner) wins++; }
      // Older logs could store a negative actual loss, which produced negative error percentages.
      var ea = errPct(pred.attLoss, a.attLoss < 0 ? null : a.attLoss), ed = errPct(pred.defLoss, a.defLoss < 0 ? null : a.defLoss);
      if (ea != null) attErr.push(ea); if (ed != null) defErr.push(ed);
      return { e: e, pred: pred, ea: ea, ed: ed };
    });
    function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
    return { rows: rows, winnerHits: wins, winnerN: n, attMAPE: avg(attErr), defMAPE: avg(defErr) };
  }
  function renderCalib(useCurrent) {
    var entries = calib();
    var sc = scoreEntries(entries, useCurrent ? state.params : null);
    $('#calib-summary').innerHTML = entries.length ? '<div class="kpis"><div class="kpi"><div class="l">Reports</div><div class="n">' + entries.length + '</div></div><div class="kpi"><div class="l">Winner correct</div><div class="n">' + (sc.winnerN ? sc.winnerHits + '/' + sc.winnerN : '—') + '</div></div><div class="kpi"><div class="l">Atk loss error</div><div class="n">' + (sc.attMAPE == null ? '—' : pct(sc.attMAPE)) + '</div></div><div class="kpi"><div class="l">Def loss error</div><div class="n">' + (sc.defMAPE == null ? '—' : pct(sc.defMAPE)) + '</div></div></div><p class="muted small">' + (useCurrent ? 'Re-scored with the <b>Legacy JS</b> estimate and the current Model Assumptions. Saved BattleSimDll predictions are not used for this view.' : 'Scored with the settings saved with each report.') + '</p>' : '<p class="muted">No reports logged yet. Run a sim, then tap <b>📓 Log real report</b>.</p>';
    $('#calib-list').innerHTML = sc.rows.map(function (row) {
      var e = row.e, a = e.actual || {};
      return '<div class="centry"><div class="h"><span>' + esc(e.label) + '</span><span class="muted small">' + esc(e.at && !isNaN(new Date(e.at).getTime()) ? new Date(e.at).toLocaleString() : 'date unknown') + '</span></div>' +
        '<div>Predicted (' + esc(row.pred.engine || 'Legacy JS') + '): <b>' + esc(row.pred.verdict) + '</b> · Atk −' + compact(row.pred.attLoss) + ' · Def −' + compact(row.pred.defLoss) + ' (' + compact(row.pred.defDead) + ' reds)</div>' +
        '<div>Real: <b>' + (a.winner ? (a.winner === 'attacker' ? 'Attacker won' : 'Walkback') : '—') + '</b>' + (a.attLoss != null ? ' · Atk −' + compact(a.attLoss) : '') + (a.defLoss != null ? ' · Def −' + compact(a.defLoss) : '') + (a.defDead != null ? ' (' + compact(a.defDead) + ' reds)' : '') + '</div>' +
        '<div class="muted small">' + (row.ea != null ? 'Atk err ' + pct(row.ea) + ' ' : '') + (row.ed != null ? 'Def err ' + pct(row.ed) : '') + (e.notes ? ' · ' + esc(e.notes) : '') + '</div>' +
        '<div class="row"><button class="btn sm" data-load="' + e.id + '">Load into simulator</button><button class="btn sm ghost danger" data-del="' + e.id + '">Delete</button></div></div>';
    }).join('');
  }
  $('#calib-rescore').addEventListener('click', function () { renderCalib(true); toast('Re-scored'); });
  $('#calib-export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify({ app: 'OnlyLords', kind: 'calibration-log', exportedAt: new Date().toISOString(), modelVersion: E.VERSION, params: state.params, entries: calib() }, null, 2)], { type: 'application/json' });
    download('onlylords-calibration-' + new Date().toISOString().slice(0, 10) + '.json', blob);
  });
  $('#calib-import').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0]; if (!file) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var data = JSON.parse(rd.result); var incoming = Array.isArray(data) ? data : data.entries;
        if (!Array.isArray(incoming)) throw new Error('no entries');
        var cur = calib(), ids = {}; cur.forEach(function (x) { ids[x.id] = 1; });
        // An imported report without attacker/defender troops was listed, and "Load into simulator"
        // then threw "Cannot read properties of undefined (reading 'troops')".
        var added = incoming.filter(function (x) { return x && x.id && x.input && x.input.attacker && x.input.attacker.troops && x.input.defender && x.input.defender.troops && !ids[x.id]; });
        setCalib(added.concat(cur)); renderCalib(); toast('Imported ' + added.length + ' report(s)');
      } catch (err) { toast('Not a valid OnlyLords calibration file'); }
      e.target.value = '';
    };
    rd.readAsText(file);
  });
  $('#calib-clear').addEventListener('click', function () { if (confirm('Delete every logged report in this browser? Export first if you want a copy.')) { setCalib([]); renderCalib(); } });
  $('#calib-list').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var entries = calib();
    if (b.dataset.del) { if (confirm('Delete this report?')) { setCalib(entries.filter(function (x) { return x.id !== b.dataset.del; })); renderCalib(); } }
    else if (b.dataset.load) {
      var en = entries.filter(function (x) { return x.id === b.dataset.load; })[0]; if (!en) return;
      if (!en.input || !en.input.attacker || !en.input.attacker.troops || !en.input.defender || !en.input.defender.troops) { toast('This report has no saved armies to load'); return; }
      // The logged input keeps the model assumptions used for that run, including attacker
      // wounded % and infirmary priority. Load left the current assumptions in place, so the
      // rerun split attacker wounded/dead differently from the logged prediction.
      if (en.input.params && typeof en.input.params === 'object') {
        state.params = Object.assign({}, state.params, clone(en.input.params));
        renderParams();
      }
      // input.attacker.stats is the stats sent to the engine, which already include the
      // selected heroes' Armament bonuses (and Legacy JS hero skills). Loading that as the
      // editable attacker stats added those bonuses a second time.
      state.attacker = { troops: clone(en.input.attacker.troops), formation: validFormation(en.input.attacker.formation, 'cav_phalanx'), stats: loggedBaseAttackerStats(en), statProfile: '', armyPreset: '', label: en.label };
      state.defender = { troops: clone(en.input.defender.troops), formation: validFormation(en.input.defender.formation, 'inf_phalanx'), stats: clone(en.input.defender.stats), statProfile: '', label: en.label, infirmaryCapacity: en.input.defender.infirmaryCapacity, currentWounded: en.input.defender.currentWounded };
      if (en.simMeta) {
        if (['campo', 'castillo', 'wonder'].indexOf(en.simMeta.mode) >= 0) state.battleMode = en.simMeta.mode;
        var metaSeed = Number(en.simMeta.seed);
        if (en.simMeta.seed != null && isFinite(metaSeed) && metaSeed >= 1) state.battleSeed = Math.max(1, Math.min(1000, Math.round(metaSeed)));
        // Damaged saved metadata (extras as text, rally as a list, mode or seed as junk) was loaded
        // as-is, and the hero panel then threw "Cannot read properties of undefined (reading '0')".
        var metaExtras = en.simMeta.extras;
        if (metaExtras && typeof metaExtras === 'object' && !Array.isArray(metaExtras) && metaExtras.attacker && typeof metaExtras.attacker === 'object' && metaExtras.defender && typeof metaExtras.defender === 'object' && metaExtras.wall && typeof metaExtras.wall === 'object') state.extras = clone(metaExtras);
        // The engine saved with the report was not restored, so Load into simulator re-ran
        // a Legacy JS report on BattleSimDll, or a BattleSimDll report on Legacy JS.
        if (en.simMeta.engine === 'legacy' || en.simMeta.engine === 'lordssim') state.engine = en.simMeta.engine;
        // Attacker heroes live in state.rally, which was not saved with the report, so loading a
        // logged BattleSimDll fight re-ran it without the attacker lineup.
        if (en.simMeta.rally && typeof en.simMeta.rally === 'object' && !Array.isArray(en.simMeta.rally) && Array.isArray(en.simMeta.rally.lineup) && Array.isArray(en.simMeta.rally.roster)) state.rally = clone(en.simMeta.rally);
        syncEngineUi();
        renderHeroes();
      }
      // A logged report whose troop grid is missing tiers crashed the side panel on Load.
      repairSides();
      renderSide('attacker'); renderSide('defender'); save();
      $('.tab[data-tab=sim]').click(); run(true);
    }
  });

  // ---------- walk time ----------
  function renderWalk() {
    var w = state.walk;
    var opts = '';
    TYPES.forEach(function (ty) { [5, 4, 3, 2, 1].forEach(function (ti) { opts += '<option value="' + ty + '-' + ti + '"' + (w.refTroop === ty + '-' + ti ? ' selected' : '') + '>T' + ti + ' ' + TN[ty] + ' (speed ' + E.BASE_STATS[ty][ti].speed + ')</option>'; }); });
    $('#ref-troop').innerHTML = opts;
    $('#ref-tiles').value = w.refTiles || ''; $('#ref-time').value = w.refTime || '';
    $('#marches').innerHTML = w.marches.map(function (m, i) {
      return '<div class="march" data-i="' + i + '"><label>Name<input data-m="label" value="' + esc(m.label) + '"></label><label>Tiles<input data-m="tiles" inputmode="decimal" value="' + esc(m.tiles) + '"></label><label>Walk time<input data-m="time" value="' + esc(m.time) + '" placeholder="m:ss"></label><button class="btn sm ghost" data-rm="' + i + '" aria-label="remove">✕</button></div>';
    }).join('');
    var st = '<div class="tablewrap"><table class="ltable"><thead><tr><th>Type</th>' + TIERS.map(function (t) { return '<th>T' + t + '</th>'; }).join('') + '</tr></thead><tbody>';
    TYPES.forEach(function (ty) { st += '<tr><td><span class="dot ' + ty + '"></span>' + TN[ty] + '</td>' + TIERS.map(function (ti) { return '<td>' + E.BASE_STATS[ty][ti].speed + '</td>'; }).join('') + '</tr>'; });
    $('#speed-table').innerHTML = st + '</tbody></table></div>';
    computeWalk();
  }
  function computeWalk() {
    var w = state.walk;
    var marches = w.marches.map(function (m) { return { label: m.label, tiles: parseNum(m.tiles), seconds: parseTime(m.time) }; });
    var refTiles = parseNum(w.refTiles), refSecs = parseTime(w.refTime);
    var rt = (w.refTroop || 'cav-5').split('-');
    var opts = refTiles > 0 && refSecs > 0 ? { refSecPerTile: refSecs / refTiles, refSpeed: E.BASE_STATS[rt[0]][rt[1]].speed } : {};
    var res = E.classifyMarches(marches, opts);
    if (!res.rows.length) { $('#walk-out').innerHTML = '<p class="muted small">Enter tiles + walk time for at least one march.</p>'; return; }
    var h = '<div class="tablewrap"><table class="ltable"><thead><tr><th>March</th><th>sec/tile</th><th>× ' + (opts.refSpeed ? 'ref' : 'fastest') + '</th><th>Read</th></tr></thead><tbody>';
    res.rows.forEach(function (r) {
      var read;
      if (opts.refSpeed) read = (r.fasterThanInf ? '<span class="tell">Faster than Inf → Cav/Rng tell</span><br>' : '<span class="slow">Inf speed or slower</span><br>') + '<span class="muted small">≈ speed ' + r.impliedSpeed.toFixed(1) + ': ' + r.likely.join(' or ') + '</span>';
      else read = r.ratio < 1.05 ? '<span class="tell">Fastest</span>' : r.ratio >= 1.4 ? '<span class="slow">≥1.4× slower — likely carries Inf/slow buffer</span>' : '<span class="muted">Similar speed</span>';
      h += '<tr><td>' + esc(r.label) + '</td><td>' + r.spt.toFixed(2) + '</td><td>' + r.ratio.toFixed(2) + '×</td><td style="text-align:left">' + read + '</td></tr>';
    });
    h += '</tbody></table></div>';
    if (!opts.refSpeed) {
      var slowCount = res.rows.filter(function (r) { return r.ratio >= 1.4; }).length;
      if (slowCount && slowCount < res.rows.length) h += '<p class="small"><span class="tell">Tell:</span> the fastest filler(s) walk ~' + Math.max.apply(null, res.rows.map(function (r) { return r.ratio; })).toFixed(2) + '× quicker than the slowest. T5 Inf is 1.59× slower than T5 Cav (1.42× vs T5 Ranged) — a fast filler that forgot the +1 Inf buffer usually means a Cav or Ranged blast.</p>';
    }
    h += '<p class="muted small">Travel speed % differences (speed gear, familiars) shift every ratio — use common sense on edge cases.</p>';
    $('#walk-out').innerHTML = h;
  }
  $('#tab-walk').addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'ref-tiles') state.walk.refTiles = t.value; else if (t.id === 'ref-time') state.walk.refTime = t.value;
    else if (t.dataset.m) { var i = +t.closest('.march').dataset.i; state.walk.marches[i][t.dataset.m] = t.value; }
    save(); computeWalk();
  });
  $('#ref-troop').addEventListener('change', function (e) { state.walk.refTroop = e.target.value; save(); computeWalk(); });
  $('#add-march').addEventListener('click', function () { state.walk.marches.push({ label: 'Filler ' + (state.walk.marches.length + 1), tiles: '', time: '' }); save(); renderWalk(); });
  $('#clear-marches').addEventListener('click', function () { state.walk.marches = [{ label: 'Filler 1', tiles: '', time: '' }]; save(); renderWalk(); });
  $('#marches').addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (!b) return; state.walk.marches.splice(+b.dataset.rm, 1); if (!state.walk.marches.length) state.walk.marches.push({ label: 'Filler 1', tiles: '', time: '' }); save(); renderWalk(); });

  // ---------- Heroes & Armaments ----------
  function persistRally() { save(); }
  function findHero(id) {
    return (state.rally.roster || []).filter(function (h) { return h.id === id; })[0] || null;
  }
  function setLineupSlot(index, heroId) {
    var lineup = state.rally.lineup.slice();
    if (heroId) {
      for (var i = 0; i < lineup.length; i++) if (lineup[i] === heroId) lineup[i] = '';
    }
    lineup[index] = heroId || '';
    state.rally.lineup = lineup;
  }
  var heroFilter = 'all';
  var heroSearch = '';
  function applyImportedProfile(profile, source) {
    state.rally.roster = (profile.heroes || []).map(function (h) { return H.normalizeHero(h); }).filter(Boolean);
    state.rally.lineup = H.selectDefaultLineup(state.rally.roster, state.rally.lineup, { mode: state.battleMode || 'campo', attackerTroops: state.attacker.troops });
    var hasStats = !!(profile.stats && H.hasBoostStats(profile.stats));
    if (hasStats) {
      state.attacker.stats = clone(profile.stats);
      state.attacker.statProfile = '';
      state.attacker.label = 'Imported Scout Boost Info war stats';
      state.rally.statsSkippedZero = false;
      renderSide('attacker');
    } else if (profile.stats) {
      state.rally.statsSkippedZero = true;
    } else {
      state.rally.statsSkippedZero = false;
    }
    state.rally.importedAt = new Date().toISOString();
    state.rally.source = source || 'import';
    persistRally();
    renderHeroes();
    updateSideSummary('attacker');
    var audit = H.inspectProfile({ heroes: state.rally.roster, stats: profile.stats });
    var msg = 'Imported ' + audit.heroCount + ' heroes (' + audit.withArmamentCount + ' with Armaments';
    if (audit.missingArmamentHeroes.length) msg += ', ' + audit.missingArmamentHeroes.length + ' missing';
    msg += ')';
    if (state.rally.statsSkippedZero) msg += ' — kept current Attacker stats (file had 0% stats)';
    toast(msg);
  }
  function importProfileText(text, source) {
    try {
      applyImportedProfile(H.parseProfile(text), source);
    } catch (err) {
      toast('Could not read that Scout profile');
    }
  }
  function armamentEditorHtml(hero) {
    var arm = hero.armament || { name: '', rating: '', lines: [], totals: {}, summary: '' };
    var lines = arm.lines && arm.lines.length ? arm.lines : [{ stat: '', pct: '' }];
    var h = '<div class="arm-edit" data-hero="' + esc(hero.id) + '">';
    h += '<div class="grid2"><label>Armament name<input data-arm="name" value="' + esc(arm.name || '') + '" placeholder="e.g. [Cavalry] Bloodrush Halberd"></label>';
    h += '<label>Rating<input data-arm="rating" inputmode="decimal" value="' + (arm.rating == null ? '' : esc(arm.rating)) + '" placeholder="950"></label></div>';
    lines.forEach(function (line, i) {
      h += '<div class="arm-row" data-line="' + i + '"><label>Stat<input data-arm="stat" value="' + esc(line.stat || '') + '" placeholder="Cavalry ATK"></label>';
      h += '<label>%<input data-arm="pct" inputmode="decimal" value="' + (line.pct === '' || line.pct == null ? '' : esc(line.pct)) + '" placeholder="10"></label>';
      h += '<button type="button" class="btn sm ghost" data-arm-act="rm-line">✕</button></div>';
    });
    h += '<div class="row wrap"><button type="button" class="btn sm" data-arm-act="add-line">+ Add stat row</button>';
    h += '<button type="button" class="btn sm" data-arm-act="two-ten">Try two 10% Cav ATK</button>';
    h += '<button type="button" class="btn sm ghost" data-arm-act="clear">Clear Armament</button></div>';
    h += '<p class="muted small">Duplicate rows stay separate and add together. Training Speed, Trap Max HP, and Army Travel Speed stay visible and are ignored in rally combat math.</p></div>';
    return h;
  }
  function renderHeroes() {
    var status = $('#heroes-status');
    var roster = state.rally.roster || [];
    var audit = H.inspectProfile({ heroes: roster, stats: state.rally.statsSkippedZero ? null : state.attacker.stats });
    if (status) {
      status.textContent = roster.length
        ? (audit.heroCount + ' heroes imported · ' + audit.withArmamentCount + ' with Armaments (' + audit.withCombatArmamentCount + ' combat)' + (state.rally.source ? ' · ' + state.rally.source : ''))
        : 'No Scout profile imported yet';
    }
    var auditEl = $('#profile-audit');
    if (auditEl) {
      if (!roster.length) {
        auditEl.classList.add('hidden');
        auditEl.innerHTML = '';
      } else {
        auditEl.classList.remove('hidden');
        var ah = '<div class="audit-pills">';
        ah += '<span class="slot-flag ok">' + audit.withCombatArmamentCount + ' combat Armaments</span>';
        ah += '<span class="slot-flag muted">' + audit.nonCombatOnlyHeroes.length + ' non-combat only</span>';
        if (audit.missingArmamentHeroes.length) ah += '<span class="slot-flag warn">⚠ ' + audit.missingArmamentHeroes.length + ' missing Armament</span>';
        if (audit.gradeZeroHeroes.length) ah += '<span class="slot-flag warn">⚠ ' + audit.gradeZeroHeroes.length + ' saved at Grade 0</span>';
        ah += '</div>';
        if (state.rally.statsSkippedZero) {
          var curLabel = (state.attacker.statProfile && P.STAT_PROFILES[state.attacker.statProfile])
            ? P.STAT_PROFILES[state.attacker.statProfile].name
            : (state.attacker.label || 'Custom stats');
          ah += '<div class="audit-warn">⚠ Boost Info stats in this Scout file are all 0% — kept your current Attacker stats (<b>' + esc(curLabel) + '</b>) so your fight is not zeroed out. Pick a stat preset or edit Attacker stats below if needed.</div>';
        }
        if (audit.missingArmamentHeroes.length) {
          ah += '<div class="audit-warn">⚠ Missing saved Armament (' + audit.missingArmamentHeroes.length + '): <b>' + esc(audit.missingArmamentHeroes.join(', ')) + '</b>. Selecting any of these adds 0% Armament bonus until scanned or edited manually.</div>';
        }
        if (audit.gradeZeroHeroes.length) {
          ah += '<div class="audit-note">Grade 0 saved for ' + esc(audit.gradeZeroHeroes.join(', ')) + ': BattleSimDll scores grade 0 like Common, so suggestions rank those heroes at Common skill values until the real grade is scanned.' + (audit.levelZeroCount ? (' ' + audit.levelZeroCount + ' heroes have Lv 0 (BattleSimDll does not use hero level).') : '') + '</div>';
        }
        auditEl.innerHTML = ah;
      }
    }
    var sel = selectedLineupHeroes();
    var sumEl = $('#lineup-armament-summary');
    if (sumEl) {
      if (!sel.length) {
        sumEl.classList.add('hidden');
        sumEl.innerHTML = '';
      } else {
        sumEl.classList.remove('hidden');
        var b = H.lineupBonuses(sel, { includeHeroSkills: false, boostInfoIncludesHeroSkills: false });
        var bStr = H.formatBonusSummary(b);
        var missSel = sel.filter(function (h) { return !h.armament; });
        var nonCombSel = sel.filter(function (h) { return h.armament && H.heroArmamentStatus(h).state === 'non_combat'; });
        var isDll = state.engine !== 'legacy';
        sumEl.className = 'arm-summary-bar' + ((missSel.length || !bStr) ? ' warn' : '');
        var sh = '<div><b>Active Armament bonus added to Attacker (' + sel.length + ' selected):</b> ' + (bStr ? esc(bStr) : '0% rally combat stats') + '</div>';
        sh += '<div class="audit-note">' + (isDll ? 'Sent to IGG BattleSimDll on top of Attacker Boost Info (IGG engine adds hero battle skills itself).' : 'Added by Legacy JS alongside JS hero skills.') + '</div>';
        if (missSel.length) sh += '<div class="audit-note" style="color:#ffd494">⚠ Missing Armament in lineup: ' + esc(missSel.map(function (h) { return h.name; }).join(', ')) + '</div>';
        if (nonCombSel.length) sh += '<div class="audit-note">Non-combat Armament only (0% rally bonus): ' + esc(nonCombSel.map(function (h) { return h.name; }).join(', ')) + '</div>';
        sumEl.innerHTML = sh;
      }
    }
    var tog = $('#hero-skills-toggle');
    if (tog) tog.checked = !!state.rally.includeHeroSkills && !state.rally.boostInfoIncludesHeroSkills;
    var slots = $('#lineup-slots');
    if (slots) {
      slots.innerHTML = [0, 1, 2, 3, 4].map(function (i) {
        var id = state.rally.lineup[i] || '';
        var hero = findHero(id);
        var opts = '<option value="">— empty slot —</option>' + roster.map(function (h) {
          var st = H.heroArmamentStatus(h);
          var tag = st.state === 'combat' ? (' · +' + st.combatTotal.toFixed(1) + '%') : (st.state === 'missing' ? ' · NO ARM' : ' · non-combat');
          return '<option value="' + esc(h.id) + '"' + (h.id === id ? ' selected' : '') + '>' + esc(h.name) + ' · ' + (h.gradeUnknown ? 'G0?' : ('G' + h.grade)) + tag + '</option>';
        }).join('');
        var body = '<div class="slot" data-slot="' + i + '"><div class="slothead"><b>Hero ' + (i + 1) + '</b><select data-slot-hero="' + i + '">' + opts + '</select></div>';
        if (hero) {
          var st = H.heroArmamentStatus(hero);
          var grade = H.GRADE_NAMES[hero.grade] || ('Grade ' + hero.grade);
          body += '<div class="muted small">' + esc(hero.name) + ' · ' + esc(grade) + ' · Lv ' + hero.level + (hero.type ? ' · ' + esc(hero.type) : '') + '</div>';
          body += '<div class="slot-flags">';
          if (st.state === 'combat') body += '<span class="slot-flag ok">✓ Rally bonus: ' + esc(st.summary) + '</span>';
          else if (st.state === 'non_combat') body += '<span class="slot-flag muted">0% rally combat (non-combat stats only)</span>';
          else body += '<span class="slot-flag warn">⚠ No Armament saved</span>';
          if (hero.gradeUnknown || hero.grade === 0) body += '<span class="slot-flag warn">⚠ Grade 0 saved → ranked as Common</span>';
          body += '</div>';
          if (hero.armament) body += '<div class="arm-badge">' + esc(hero.armament.summary || H.summarizeArmament(hero.armament)) + '</div>';
          body += '<div class="row wrap"><button type="button" class="btn sm" data-edit-hero="' + esc(hero.id) + '">' + (state.rally.editingHeroId === hero.id ? 'Hide Armament editor' : 'Edit Armament') + '</button></div>';
          if (state.rally.editingHeroId === hero.id) body += armamentEditorHtml(hero);
        }
        return body + '</div>';
      }).join('');
    }
    var ctrlEl = $('#hero-roster-controls');
    if (ctrlEl) {
      if (!roster.length) ctrlEl.classList.add('hidden');
      else {
        ctrlEl.classList.remove('hidden');
        var counts = { all: audit.heroCount, combat: audit.withCombatArmamentCount, non_combat: audit.nonCombatOnlyHeroes.length, missing: audit.missingArmamentHeroes.length };
        var labels = { all: 'All', combat: 'Combat Armaments', non_combat: 'Non-combat only', missing: 'Missing Armament' };
        $all('[data-hero-filter]', ctrlEl).forEach(function (btn) {
          var fk = btn.dataset.heroFilter;
          btn.textContent = labels[fk] + ' (' + counts[fk] + ')';
          btn.classList.toggle('on', fk === heroFilter);
        });
      }
    }
    var rosterEl = $('#hero-roster');
    if (rosterEl) {
      var q = String(heroSearch || '').trim().toLowerCase();
      var filtered = roster.filter(function (h) {
        var st = H.heroArmamentStatus(h);
        if (heroFilter !== 'all' && st.state !== heroFilter) return false;
        if (q) {
          var hay = (h.name + ' ' + (h.type || '') + ' ' + (h.armament ? (h.armament.name + ' ' + h.armament.summary) : 'missing no armament')).toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      });
      rosterEl.innerHTML = filtered.length ? filtered.map(function (h) {
        var on = state.rally.lineup.indexOf(h.id) >= 0;
        var st = H.heroArmamentStatus(h);
        var cls = 'hero-chip' + (on ? ' on' : '') + (st.state === 'missing' ? ' missing' : st.state === 'non_combat' ? ' noncombat' : '');
        var tag = st.state === 'combat'
          ? '<span class="chip-tag combat">+' + st.combatTotal.toFixed(1) + '%</span>'
          : (st.state === 'missing' ? '<span class="chip-tag missing">missing</span>' : '<span class="chip-tag noncombat">non-combat</span>');
        return '<button type="button" class="' + cls + '" data-toggle-hero="' + esc(h.id) + '">' + esc(h.name) + tag + '</button>';
      }).join('') : (roster.length ? '<div class="muted small">No heroes match this filter.</div>' : '');
    }
  }
  function writeArmamentFromEditor(hero, editor) {
    var nameEl = $('[data-arm=name]', editor);
    var ratingEl = $('[data-arm=rating]', editor);
    var lines = $all('.arm-row', editor).map(function (row) {
      var pctEl = $('[data-arm=pct]', row);
      var pctRaw = pctEl ? String(pctEl.value).trim() : '';
      var pct = parseNum(pctRaw);
      // Unreadable text ("abc") used to become 0% and silently drop that Armament line.
      if (pctRaw !== '' && !isNumericEntry(pctRaw)) {
        var prevArm = hero.armament && hero.armament.lines && hero.armament.lines[+row.dataset.line];
        pct = prevArm && prevArm.pct != null && prevArm.pct !== '' ? prevArm.pct : 0;
      }
      return { stat: ($('[data-arm=stat]', row) || {}).value || '', pct: pct };
    }).filter(function (line) { return String(line.stat || '').trim(); });
    if (!lines.length && !(nameEl && nameEl.value) && !(ratingEl && ratingEl.value)) {
      hero.armament = null;
      return;
    }
    hero.armament = H.normalizeArmament({
      name: nameEl ? nameEl.value : 'Armament',
      rating: ratingEl && ratingEl.value !== '' ? ((isNumericEntry(ratingEl.value) || !(hero.armament && hero.armament.rating != null)) ? parseNum(ratingEl.value) : hero.armament.rating) : null,
      lines: lines
    });
  }
  function bindHeroes() {
    $('#profile-import-paste').addEventListener('click', function () {
      importProfileText($('#profile-paste').value, 'pasted JSON');
    });
    $('#profile-import-file').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0]; if (!file) return;
      var rd = new FileReader();
      rd.onload = function () { importProfileText(rd.result, file.name); e.target.value = ''; };
      rd.readAsText(file);
    });
    $('#profile-clear').addEventListener('click', function () {
      state.rally = H.defaultRallyState();
      persistRally(); renderHeroes(); updateSideSummary('attacker'); toast('Roster cleared');
    });
    $('#hero-skills-toggle').addEventListener('change', function (e) {
      state.rally.includeHeroSkills = !!e.target.checked;
      state.rally.boostInfoIncludesHeroSkills = !e.target.checked;
      persistRally(); updateSideSummary('attacker');
    });
    function modeDisplayName(m) {
      if (m === 'wonder') return 'Wonder';
      if (m === 'castillo') return 'Castle';
      return 'Field';
    }
    function renderSuggestRows(ranked, meta) {
      var box = $('#lineup-suggest');
      if (!box) return;
      var best = ranked[0];
      var next = best.ids.slice();
      while (next.length < 5) next.push('');
      state.rally.lineup = next;
      persistRally(); renderHeroes(); updateSideSummary('attacker');
      var headerNote = meta.isDll
        ? ('IGG BattleSimDll · ' + esc(modeDisplayName(meta.mode)) + ' · realistic rally comps only (top ' + meta.evaluatedCount + ' candidates ranked by DLL)')
        : ('Legacy JS estimate (not IGG) · ' + esc(modeDisplayName(meta.mode)) + ' · realistic rally comps only' + (meta.fallbackReason ? (' · ' + esc(meta.fallbackReason)) : ''));
      box.innerHTML = '<p>Ranked 5-hero lineups <span class="muted small">(' + headerNote + ')</span></p><ol class="suggest-list">' +
        ranked.slice(0, 5).map(function (row, idx) {
          var g0Note = row.hasGradeUnknown ? ' · <span class="audit-warn" style="display:inline-block;white-space:nowrap;padding:1px 6px;margin:0">⚠ G0 as Common</span>' : '';
          var statPart = meta.isDll
            ? ('atk −' + fmt(row.attackerLosses) + ' · def −' + fmt(row.defenderLosses))
            : ('Cav ATK ' + row.effectiveCavAtk.toFixed(1) + '% · atk −' + fmt(row.attackerLosses) + ' · def −' + fmt(row.defenderLosses));
          return '<li>' + esc(row.names.join(', ')) + ' · ' + esc(row.verdict) + ' · ' + statPart + g0Note +
            ' <button type="button" class="btn sm ghost" data-use-suggest="' + idx + '">Use</button></li>';
        }).join('') + '</ol>';
      box._lastRanked = ranked.slice(0, 5);
      toast('Suggested ' + best.names.join(', '));
      if (box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    var suggestBox = $('#lineup-suggest');
    if (suggestBox) {
      suggestBox.addEventListener('click', function (e) {
        var useBtn = e.target.closest('[data-use-suggest]');
        if (!useBtn || !suggestBox._lastRanked) return;
        var row = suggestBox._lastRanked[+useBtn.dataset.useSuggest];
        if (!row) return;
        var next = row.ids.slice();
        while (next.length < 5) next.push('');
        state.rally.lineup = next;
        persistRally(); renderHeroes(); updateSideSummary('attacker');
        toast('Applied ' + row.names.join(', '));
      });
    }
    $('#suggest-lineup').addEventListener('click', async function () {
      if (!state.rally.roster.length) { toast('Import a Scout profile first'); return; }
      var btn = $('#suggest-lineup');
      var origLabel = btn ? btn.textContent : 'Suggest best 5-hero lineup';
      var mode = state.battleMode || 'campo';
      var input = {
        attacker: { troops: clone(state.attacker.troops), formation: state.attacker.formation, stats: clone(state.attacker.stats) },
        defender: { troops: clone(state.defender.troops), formation: state.defender.formation, stats: clone(state.defender.stats), infirmaryCapacity: parseNum(state.defender.infirmaryCapacity), currentWounded: parseNum(state.defender.currentWounded) },
        params: clone(state.params)
      };
      var hOpts = heroSimOpts();
      hOpts.mode = mode;
      hOpts.attackerTroops = state.attacker.troops;
      var useDll = (state.engine || 'lordssim') === 'lordssim' && SC && typeof SC.simulateRemote === 'function' && typeof H.rankLineupsWithBattleSim === 'function';
      if (useDll) {
        if (btn) { btn.disabled = true; btn.textContent = '⏳ Ranking with BattleSimDll…'; }
        try {
          var dllRes = await H.rankLineupsWithBattleSim(state.rally.roster, input, SC, buildLordsSimOpts(), hOpts);
          if (!dllRes.ranked.length) { toast('No realistic lineups to rank'); return; }
          renderSuggestRows(dllRes.ranked, { isDll: true, mode: dllRes.mode, evaluatedCount: dllRes.evaluatedCount });
          return;
        } catch (err) {
          var fallbackRanked = H.suggestLineups(state.rally.roster, input, hOpts);
          if (!fallbackRanked.length) { toast('No realistic lineups to rank'); return; }
          renderSuggestRows(fallbackRanked, { isDll: false, mode: mode, fallbackReason: 'BattleSimDll unavailable' });
          return;
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = origLabel; }
        }
      }
      var ranked = H.suggestLineups(state.rally.roster, input, hOpts);
      if (!ranked.length) { toast('No realistic lineups to rank'); return; }
      renderSuggestRows(ranked, { isDll: false, mode: mode });
    });
    $('#lineup-slots').addEventListener('change', function (e) {
      if (e.target.matches && e.target.matches('[data-arm=rating]')) {
        var ratingEditor = e.target.closest('.arm-edit');
        var ratingHero = ratingEditor && findHero(ratingEditor.dataset.hero);
        var ratingStored = ratingHero && ratingHero.armament && ratingHero.armament.rating != null ? String(ratingHero.armament.rating) : '';
        if (e.target.value.trim() !== ratingStored && !(ratingStored !== '' && isNumericEntry(e.target.value) && parseNum(e.target.value) === Number(ratingStored))) e.target.value = ratingStored;
      }
      if (e.target.matches && e.target.matches('[data-arm=pct]')) {
        var pctEditor = e.target.closest('.arm-edit');
        var pctHero = pctEditor && findHero(pctEditor.dataset.hero);
        var pctRow = e.target.closest('.arm-row');
        var pctLine = pctHero && pctHero.armament && pctHero.armament.lines && pctRow && pctHero.armament.lines[+pctRow.dataset.line];
        if (pctLine) {
          var pctShown = pctLine.pct == null || pctLine.pct === '' ? '' : String(pctLine.pct);
          if (e.target.value.trim() !== pctShown && !(pctShown !== '' && isNumericEntry(e.target.value) && parseNum(e.target.value) === Number(pctLine.pct))) e.target.value = pctShown;
        }
      }
      if (e.target.dataset.slotHero != null) {
        setLineupSlot(+e.target.dataset.slotHero, e.target.value);
        persistRally(); renderHeroes(); updateSideSummary('attacker');
      }
    });
    $('#lineup-slots').addEventListener('click', function (e) {
      var edit = e.target.closest('[data-edit-hero]');
      if (edit) {
        state.rally.editingHeroId = state.rally.editingHeroId === edit.dataset.editHero ? '' : edit.dataset.editHero;
        persistRally(); renderHeroes();
        return;
      }
      var actBtn = e.target.closest('[data-arm-act]');
      if (!actBtn) return;
      var editor = actBtn.closest('.arm-edit');
      var hero = findHero(editor && editor.dataset.hero);
      if (!hero) return;
      var act = actBtn.dataset.armAct;
      if (act === 'add-line') {
        writeArmamentFromEditor(hero, editor);
        hero.armament = hero.armament || H.normalizeArmament({ name: 'Armament', lines: [] });
        hero.armament.lines.push({ stat: 'Cavalry ATK', pct: 0 });
        hero.armament = H.normalizeArmament(hero.armament);
      } else if (act === 'rm-line') {
        var row = actBtn.closest('.arm-row');
        writeArmamentFromEditor(hero, editor);
        if (hero.armament && row) hero.armament.lines.splice(+row.dataset.line, 1);
        hero.armament = hero.armament && hero.armament.lines.length ? H.normalizeArmament(hero.armament) : null;
      } else if (act === 'two-ten') {
        hero.armament = H.twoTenCavAtkArmament();
        toast('Applied two 10% Cav ATK rows');
      } else if (act === 'clear') {
        hero.armament = null;
      }
      persistRally(); renderHeroes(); updateSideSummary('attacker');
    });
    $('#lineup-slots').addEventListener('input', function (e) {
      var editor = e.target.closest('.arm-edit');
      if (!editor) return;
      var hero = findHero(editor.dataset.hero);
      if (!hero) return;
      writeArmamentFromEditor(hero, editor);
      persistRally();
      var badge = editor.parentNode.querySelector('.arm-badge');
      if (badge && hero.armament) badge.textContent = hero.armament.summary;
      updateSideSummary('attacker');
    });
    var searchEl = $('#hero-search');
    if (searchEl) searchEl.addEventListener('input', function () { heroSearch = searchEl.value; renderHeroes(); });
    var pillsEl = $('#hero-filter-pills');
    if (pillsEl) pillsEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-hero-filter]');
      if (!btn) return;
      heroFilter = btn.dataset.heroFilter || 'all';
      renderHeroes();
    });
    $('#hero-roster').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-toggle-hero]');
      if (!chip) return;
      var id = chip.dataset.toggleHero;
      var idx = state.rally.lineup.indexOf(id);
      if (idx >= 0) state.rally.lineup[idx] = '';
      else {
        var empty = state.rally.lineup.indexOf('');
        if (empty < 0) { toast('All 5 hero slots are filled'); return; }
        state.rally.lineup[empty] = id;
      }
      persistRally(); renderHeroes(); updateSideSummary('attacker');
    });
  }
  function importProfileFromHash() {
    if (!location.hash || location.hash.indexOf('profile=') < 0) return;
    try {
      var profile = H.parseProfileHash(location.hash);
      if (profile) {
        applyImportedProfile(profile, 'simulator link');
        if (window.history && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
      }
    } catch (err) {
      toast('Could not import #profile= link');
    }
  }

  // ---------- engine bar ----------
  function syncEngineUi() {
    var isDll = state.engine !== 'legacy';
    var sel = $('#engine-select'); if (sel) sel.value = isDll ? 'lordssim' : 'legacy';
    var badge = $('#engine-badge');
    if (badge) {
      badge.textContent = isDll ? 'IGG BattleSimDll (live)' : 'Legacy JS estimate (not IGG)';
      badge.className = 'badge ' + (isDll ? 'engine' : 'warn');
    }
    var ver = $('#engine-ver'); if (ver) ver.textContent = isDll ? 'IGG BattleSimDll' : 'Legacy JS v1.1';
    var mw = $('#mode-wrap'); if (mw) mw.style.display = isDll ? '' : 'none';
    var sw = $('#seed-wrap'); if (sw) sw.style.display = isDll ? '' : 'none';
    var exw = $('#engine-extras-wrap'); if (exw) exw.style.display = isDll ? '' : 'none';
    var bm = $('#battle-mode'); if (bm) bm.value = state.battleMode || 'campo';
    var bs = $('#battle-seed'); if (bs) bs.value = state.battleSeed || 1;
    var wallWrap = $('#wall-extras'); if (wallWrap) wallWrap.style.display = (isDll && state.battleMode === 'castillo') ? '' : 'none';
    var wonderNote = $('#wonder-mode-note'); if (wonderNote) wonderNote.style.display = (isDll && state.battleMode === 'wonder') ? '' : 'none';
    $all('[data-extra]').forEach(function (inp) {
      var val = getPath(state.extras, inp.dataset.extra);
      var keepZero = inp.dataset.extra === 'wall.hp' || inp.dataset.extra === 'wall.def' || inp.dataset.extra === 'wall.tower';
      inp.value = (val === '' || val == null || (!keepZero && val === 0)) ? '' : val;
    });
    $all('[data-extra-text]').forEach(function (inp) {
      inp.value = getPath(state.extras, inp.dataset.extraText) || '';
    });
    $all('[data-extra-check]').forEach(function (inp) {
      inp.checked = !!getPath(state.extras, inp.dataset.extraCheck);
    });
    updateFamiliarWarnings();
  }
  function updateFamiliarWarnings() {
    ['attacker', 'defender'].forEach(function (side) {
      var el = $('[data-fam-warn="' + side + '"]');
      if (!el) return;
      var raw = getPath(state.extras, side + '.familiars') || '';
      if (!String(raw).trim()) { el.textContent = ''; return; }
      var parsed = parseFamiliarNames(raw);
      var msgs = [];
      if (parsed.unrecognized && parsed.unrecognized.length) {
        msgs.push('⚠ Unrecognized familiar(s) will not be sent: ' + parsed.unrecognized.join(', ') + ' — pick from the dropdown above.');
      }
      if (parsed.ignored && parsed.ignored.length) {
        msgs.push('⚠ Only the first 5 familiars are sent; ignored: ' + parsed.ignored.join(', ') + '.');
      }
      el.textContent = msgs.join(' ');
    });
  }
  function populateFamiliarPickers() {
    var list = (SC && Array.isArray(SC.CANONICAL_FAMILIARS)) ? SC.CANONICAL_FAMILIARS : [];
    $all('[data-fam-select]').forEach(function (sel) {
      var cur = sel.value;
      var h = '<option value="">+ Add familiar (' + list.length + ')…</option>';
      list.forEach(function (name) {
        h += '<option value="' + esc(name) + '">' + esc(name) + '</option>';
      });
      sel.innerHTML = h;
      if (cur) sel.value = cur;
    });
  }
  function addPickedFamiliar(side) {
    var sel = $('[data-fam-select="' + side + '"]');
    var lvlEl = $('[data-fam-level="' + side + '"]');
    var inp = $('[data-extra-text="' + side + '.familiars"]');
    if (!sel || !sel.value) return;
    var famName = sel.value;
    var lvl = Math.max(1, Math.min(10, parseInt(lvlEl ? lvlEl.value : '10', 10) || 10));
    var currentRaw = String(getPath(state.extras, side + '.familiars') || '').trim();
    var parsed = parseFamiliarNames(currentRaw);
    if (parsed.items && parsed.items.length >= 5) {
      toast('Max 5 familiars per side — remove one first');
      sel.value = '';
      return;
    }
    var already = (parsed.items || []).some(function (it) { return String(it.name || '').toLowerCase() === famName.toLowerCase(); });
    if (already) {
      toast(famName + ' is already listed');
      sel.value = '';
      return;
    }
    var token = lvl < 10 ? (famName + ' L' + lvl) : famName;
    var next = currentRaw ? (currentRaw.replace(/[,\s]+$/, '') + ', ' + token) : token;
    setPath(state.extras, side + '.familiars', next);
    if (inp) inp.value = next;
    sel.value = '';
    updateFamiliarWarnings();
    save();
  }
  function bindEngineBar() {
    var sel = $('#engine-select');
    if (sel) sel.addEventListener('change', function () { state.engine = sel.value; syncEngineUi(); renderParams(); ['attacker', 'defender'].forEach(function (sd) { var o = $('[data-order]', $('#side-' + sd)); if (o) o.innerHTML = 'Hit order (front → back): ' + formationOrder(state[sd].formation); });
      // Formation buttons show the engine's front line, so redraw them when the engine changes.
      renderSide('attacker'); renderSide('defender');
      renderHeroes(); updateSideSummary('attacker'); save(); });
    var bm = $('#battle-mode');
    if (bm) bm.addEventListener('change', function () { state.battleMode = bm.value; syncEngineUi(); save(); });
    var bs = $('#battle-seed');
    if (bs) bs.addEventListener('input', function () {
      state.battleSeed = Math.max(1, Math.min(1000, parseInt(bs.value, 10) || 1));
      save();
    });
    if (bs) bs.addEventListener('change', function () {
      state.battleSeed = Math.max(1, Math.min(1000, parseInt(bs.value, 10) || 1));
      bs.value = state.battleSeed;
      save();
    });
    var bar = $('#engine-bar');
    if (bar) {
      bar.addEventListener('input', function (e) {
        if (e.target.dataset && e.target.dataset.extra) {
          var raw = e.target.value.trim();
          // Unreadable text ("abc") used to be stored as 0. For wall HP, blank means the
          // 240k default and 0 means a broken wall, so a typo silently broke the wall.
          if (raw !== '' && !isNumericEntry(raw)) { save(); return; }
          var extraVal = raw === '' ? '' : parseNum(raw);
          // Wall HP, wall DEF, tower, and traps cannot be negative. BattleSimDll uses 0 for them,
          // so store 0 instead of leaving a negative number in the field.
          if (typeof extraVal === 'number' && extraVal < 0 && /^wall\./.test(e.target.dataset.extra)) extraVal = 0;
          // Debuffs, counters, and mana cannot be negative either; BattleSimDll uses 0 for them.
          if (typeof extraVal === 'number' && extraVal < 0 && /^(attacker|defender)\./.test(e.target.dataset.extra)) extraVal = 0;
          setPath(state.extras, e.target.dataset.extra, extraVal);
          save();
        } else if (e.target.dataset && e.target.dataset.extraText) {
          setPath(state.extras, e.target.dataset.extraText, e.target.value);
          if (/\.familiars$/.test(e.target.dataset.extraText)) updateFamiliarWarnings();
          save();
        }
      });
      bar.addEventListener('change', function (e) {
        if (e.target.dataset && e.target.dataset.extra) {
          var extraPath = e.target.dataset.extra;
          var storedExtra = getPath(state.extras, extraPath);
          var keepZeroExtra = extraPath === 'wall.hp' || extraPath === 'wall.def' || extraPath === 'wall.tower';
          var shownExtra = (storedExtra === '' || storedExtra == null || (!keepZeroExtra && storedExtra === 0)) ? '' : String(storedExtra);
          if (e.target.value.trim() !== shownExtra) e.target.value = shownExtra;
        }
        if (e.target.dataset && e.target.dataset.extraCheck) {
          setPath(state.extras, e.target.dataset.extraCheck, !!e.target.checked);
          save();
        }
      });
    }
    populateFamiliarPickers();
    if (bar) {
      bar.addEventListener('change', function (e) {
        if (e.target.dataset && e.target.dataset.famSelect && e.target.value) {
          addPickedFamiliar(e.target.dataset.famSelect);
        }
      });
      bar.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('[data-fam-add]');
        if (btn) addPickedFamiliar(btn.dataset.famAdd);
      });
    }
    syncEngineUi();
  }

  // ---------- init ----------
  renderSide('attacker'); renderSide('defender'); bindSide('attacker'); bindSide('defender');
  renderParams(); updateSplitNote(); renderWalk();
  bindEngineBar(); bindHeroes(); renderHeroes(); importProfileFromHash();
  window.addEventListener('hashchange', importProfileFromHash);
  window.OnlyLordsApp = { state: function () { return state; }, run: run, lastResult: function () { return lastResult; }, drawCard: function () { return drawCard(lastResult, lastInput); }, parseNum: parseNum, parseTime: parseTime, importProfileText: importProfileText, renderHeroes: renderHeroes };
})();
