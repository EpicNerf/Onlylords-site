/*!
 * OnlyLords website UI languages. English text stays in the page/app code; this file
 * translates the rendered text nodes, placeholders, option labels, toasts and dialogs
 * from dictionaries in js/i18n/<lang>.js. Arabic lays the page out right-to-left.
 * Nothing is published by adding this file; it only changes what the visitor sees.
 */
(function () {
  'use strict';
  var LANGS = [
    ['ar', 'العربية'], ['en', 'English'], ['es', 'Español'], ['ru', 'Русский'], ['nl', 'Nederlands'],
    ['zh-CN', '简体中文'], ['zh-TW', '繁體中文'], ['ja', '日本語'], ['ko', '한국어'], ['fr', 'Français'],
    ['de', 'Deutsch'], ['pt', 'Português'], ['it', 'Italiano'], ['tr', 'Türkçe'],
    ['vi', 'Tiếng Việt'], ['th', 'ไทย']
  ];
  var KEY = 'onlylords.v1.lang';
  var PACKS = window.OnlyLordsI18nPacks = window.OnlyLordsI18nPacks || {};
  var lang = 'en', dict = null, rules = [], applying = false;
  var textOrig = new WeakMap(), attrOrig = new WeakMap();

  function supported(c) { return LANGS.some(function (l) { return l[0] === c; }); }
  function deviceLang() {
    var l = (navigator.language || 'en'), low = l.toLowerCase();
    if (low.indexOf('zh') === 0) return /tw|hk|mo|hant/.test(low) ? 'zh-TW' : 'zh-CN';
    var base = low.split('-')[0];
    return supported(base) ? base : 'en';
  }
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }

  var NUM = '([-+−]?[\\d.,:/%+−×]*\\d[\\d.,:/%+−×]*[kKmMbB]?|[—?\\-]+)';
  function compile(en, tr) {
    var rx = '^', re = /\{(n|s)\}/g, m, last = 0;
    while ((m = re.exec(en))) {
      rx += esc(en.slice(last, m.index)) + (m[1] === 'n' ? NUM : '(.+?)');
      last = m.index + m[0].length;
    }
    rx += esc(en.slice(last)) + '$';
    return { re: new RegExp(rx), tr: tr, len: en.replace(/\{(n|s)\}/g, '').length };
  }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function loadPack(code, cb) {
    if (code === 'en' || PACKS[code]) return cb();
    var s = document.createElement('script');
    s.src = './js/i18n/' + code.toLowerCase() + '.js';
    s.onload = cb; s.onerror = cb;
    document.head.appendChild(s);
  }
  // Some generated packs contain machine artifacts: U+2581 between words, U+2047 where an
  // emoji was, placeholder tokens rewritten as {n}/{s} (this loader substitutes {1}, {2}),
  // and a few entries that are pure garbage. Clean what is recoverable; drop what is not so
  // the English text shows instead of corrupted text.
  var EMOJI_RE = /[\u2194-\u21AA\u2300-\u23FF\u2460-\u27BF\u2B00-\u2BFF\uD83C-\uD83E][\uDC00-\uDFFF]?\uFE0F?/g;
  function emojiList(s) { return String(s).match(EMOJI_RE) || []; }
  function cleanPackEntry(en, tr) {
    if (typeof tr !== 'string') return null;
    var t = tr.replace(/\u2581/g, ' ').replace(/[ \t]{2,}/g, ' ').trim();
    if (!t) return null;
    if (/\uFFFD/.test(t)) return null;
    if (/\u2047/.test(t)) {
      var ke = emojiList(en), n = (t.match(/\u2047/g) || []).length;
      if (ke.length !== n) return null;
      var i = 0;
      t = t.replace(/\u2047/g, function () { return ke[i++]; });
    }
    // Leading symbol artifacts (box glyphs) standing in for the English leading emoji.
    var lead = en.match(EMOJI_RE);
    if (lead && en.indexOf(lead[0]) === 0 && /^[\u25A0\u25A1\u25A2\u25AA\u25AB\u25CB\u25CF\u2610\u2751\u2752\u274F\u2750]/.test(t)) {
      t = lead[0] + t.replace(/^[\u25A0\u25A1\u25A2\u25AA\u25AB\u25CB\u25CF\u2610\u2751\u2752\u274F\u2750]\s*/, ' ');
      t = t.replace(/^(\S+)\s+/, '$1 ');
    }
    if (/[\u25A0\u25A1\u25AA\u25AB\u2610\u2665\u2020]/.test(t) && !/[\u25A0\u25A1\u25AA\u25AB\u2610\u2665\u2020]/.test(en)) return null;
    if (/<\s*\/?\s*\d*\s*>|\[\d+>|#{4,}|\.{8,}|-{8,}|::\d/.test(t)) return null;
    var kp = en.match(/\{(n|s)\}/g) || [];
    if (kp.length) {
      var idx = t.match(/\{\d+\}/g) || [];
      if (!idx.length) {
        var named = t.match(/\{(n|s)\}/g) || [];
        if (named.length !== kp.length) return null;
        var j = 0;
        t = t.replace(/\{(n|s)\}/g, function () { return '{' + (++j) + '}'; });
      } else if (idx.length !== kp.length) return null;
    } else if (/\{\d+\}|\{(n|s)\}/.test(t)) {
      return null;
    }
    // Same word repeated 3+ times in a row where the English does not repeat it (e.g. Turkish "Simulator" x5).
    var rep = t.match(/(\S+)(?:\s+\1){2,}/);
    if (rep && en.indexOf(rep[1] + ' ' + rep[1]) < 0) return null;
    // Translation lost every letter/number of a source that had some, or is mostly punctuation.
    var letters = t.replace(/[\s\p{P}\p{S}\d]/gu, '');
    if (!letters && /[A-Za-z]/.test(en)) return null;
    return t;
  }

  // Hand-checked replacements for pack entries that decoded into unrelated words (not recoverable by cleanup).
  var COMBAT_TERMS = ['BURN', 'WALKBACK', 'CAPPED', 'WONDER CAPTURED', 'ATTACKER WINS', 'DEFENDER HOLDS', 'WALL HOLDS', 'Empty Target', 'No Attack', 'Counter Advantage', 'Countered', 'Mixed Front', 'Neutral', 'Infantry', 'Ranged', 'Cavalry', 'Siege', 'Inf', 'Rng', 'Cav', 'Infantry Phalanx', 'Ranged Phalanx', 'Cavalry Phalanx', 'Infantry Wedge', 'Ranged Wedge', 'Cavalry Wedge', 'Inf+Rng', 'Rng+Cav', 'Cav+Inf', 'front: {s}'];
  var RESULT_LABELS = ['🏥 Infirmary overflow', 'Def wounded', 'Def reds (dead)', 'Attacker losses', 'Defender losses', '🖼 Result card PNG', '📋 Copy for Discord', '📓 Log real report', 'overflow past infirmary', '{n} open beds', 'Attacker wounded', 'Attacker dead', 'Atk left', 'Def left', 'Wounded (infirmary)', 'Reds (dead)', '🏥 {n} beds left', '{n}% of {n}', 'Counter Advantage: {s} vs {s} front', '{s}: {s} vs {s} front', '{s} · {s} vs {s} front', 'Type', 'Total', 'Defender losses by tier',
    'March', 'Clear', '+ Add march', 'Name', 'Tiles', 'Walk time', 'sec/tile', '× ref', 'Read', 'Filler {n}',
    'T{n} Infantry (speed {n})', 'T{n} Ranged (speed {n})', 'T{n} Cavalry (speed {n})', 'T{n} Siege (speed {n})', 'T{n} Infantry', 'T{n} Ranged', 'T{n} Cavalry', 'T{n} Siege',
    '≈ speed {n}: {s}', '{s} or {s}', 'Faster than Inf → Cav/Rng tell', 'Inf speed or slower', '≥1.4× slower — likely carries Inf/slow buffer', 'Similar speed', 'Fastest',
    'Inf Trap 2M (Inf Phalanx)', 'Ranged Trap 2M (Ranged Phalanx)', 'Cav Trap 2M (Cav Phalanx)', '424 Trap 2M (Cav Wedge)', 'Inf Trap 2M (Inf Phalanx) (as attacker)', 'Ranged Trap 2M (Ranged Phalanx) (as attacker)', 'Cav Trap 2M (Cav Phalanx) (as attacker)', '424 Trap 2M (Cav Wedge) (as attacker)', 'Inf Trap 2M (Inf Phalanx) (as defender)', 'Ranged Trap 2M (Ranged Phalanx) (as defender)', 'Cav Trap 2M (Cav Phalanx) (as defender)', '424 Trap 2M (Cav Wedge) (as defender)', 'Example trap (400% all) — replace with scout', 'Example mid account (250% all)', 'Pure Inf', 'Pure Ranged', 'Pure Cav', 'Tier mix', 'Clear troops', 'Fill troops', 'Army', 'Skins', 'Artifacts', 'Familiars', '🏥 Infirmary', 'Infirmary capacity', 'Infirmary bed priority', '⬇ Export JSON', '⬆ Import JSON', 'Clear log', '↻ Re-score with Legacy JS settings', 'Calibration Log', 'Log the real battle report', 'Walkback / attacker lost', 'Defender losses (total)', 'High tiers first', 'Proportional across tiers', '— pick a preset —', '🛡 Defender', '🗡 Attacker / Rally', 'Blank (0%)', 'Formation'];
  var PACK_FIXES = {
    ko: { 'Simulator': '시뮬레이터', 'Walk Time': '행군 시간', 'Calibration': '보정' },
    nl: { "Nerf's Warbook · Rally Simulator": "Nerf's Warbook · Rally-simulator", 'Walk Time': 'Looptijd' },
    th: { "Nerf's Warbook · Rally Simulator": "Nerf's Warbook · ระบบจำลองการรวมพล" },
    // Calibration / log-dialog labels that decoded into unrelated words or garbage.
    'zh-CN': { 'Cancel': '取消', 'Notes': '备注', 'Defender wounded': '防守方受伤', 'Log the real battle report': '记录真实战报' },
    'zh-TW': { 'Reports': '報告', 'Defender dead (reds)': '防守方死亡（紅損）', 'Defender wounded': '防守方受傷' },
    fr: { 'Real:': 'Réel :', 'Attacker won': "L'attaquant a gagné", 'Defender dead (reds)': 'Défenseur mort (rouges)', 'Label': 'Étiquette', 'Def err {n}': 'Erreur déf. {n}' },
    ko: { 'Simulator': '시뮬레이터', 'Walk Time': '행군 시간', 'Calibration': '보정', 'Cancel': '취소', 'Save': '저장', 'Delete': '삭제', 'Notes': '메모', 'Label': '라벨', 'Reports': '보고서', 'Defender wounded': '방어자 부상' },
    ru: { 'Save': 'Сохранить', 'Real:': 'Реально:', 'Log the real battle report': 'Записать реальный боевой отчёт' },
    vi: { 'Defender dead (reds)': 'Bên thủ chết (reds)' }
  };

  function usePack(code) {
    dict = null; rules = [];
    var p = PACKS[code]; if (!p) return;
    if (PACK_FIXES[code]) {
      p = Object.assign({}, p, PACK_FIXES[code]);
    }
    // Combat verdicts and counter labels are game terms. Several packs translated them
    // into unrelated words (Japanese BURN -> ログイン, Korean WALKBACK -> 팟캐스트,
    // zh-CN BURN -> 你说什么?). Keep the English terms outside Arabic, whose verdicts are usable.
    if (code !== 'ar' && code !== 'en') {
      var keepEnglish = {};
      COMBAT_TERMS.forEach(function (term) { keepEnglish[term] = term; });
      // Result labels decoded into unrelated words or garbage in several packs
      // (zh-TW DEF REDS became repeated 退约, Italian DEF WOUNDED became "Sconfiggere i feriti",
      // zh-CN Copy for Discord became repeated 坐). Keep these labels in English too.
      RESULT_LABELS.forEach(function (term) { keepEnglish[term] = term; });
      p = Object.assign({}, p, keepEnglish);
    }
    dict = {};
    Object.keys(p).forEach(function (k) {
      var cleaned = cleanPackEntry(k, p[k]);
      if (cleaned == null) return;
      if (/\{(n|s)\}/.test(k)) rules.push(compile(k, cleaned)); else dict[k] = cleaned;
    });
    rules.sort(function (a, b) { return b.len - a.len; });
  }

  function trCore(s, depth) {
    if (!dict || !s) return s;
    if (Object.prototype.hasOwnProperty.call(dict, s)) return dict[s];
    for (var i = 0; i < rules.length; i++) {
      var m = rules[i].re.exec(s);
      if (!m) continue;
      var out = rules[i].tr;
      for (var g = 1; g < m.length; g++) {
        var v = m[g] == null ? '' : m[g];
        if (depth < 3 && /[A-Za-z]{2,}/.test(v)) v = trCore(v, depth + 1);
        out = out.split('{' + g + '}').join(v);
      }
      return out;
    }
    return s;
  }
  function translate(s) {
    if (!dict || s == null) return s;
    var core = String(s).trim();
    if (!core) return s;
    var t = trCore(core, 0);
    if (t === core && /→/.test(core)) {
      var arrow = core.split(/(→)/), ch = false;
      arrow = arrow.map(function (p) {
        if (p === '→') return '←';
        var lead = p.match(/^\s*/)[0], tail = p.match(/\s*$/)[0], c = p.trim();
        if (!c) return p;
        var q = trCore(c, 1);
        if (q === c && /\+/.test(c)) q = c.split(/(\s*\+\s*)/).map(function (x) { return /^\s*\+\s*$/.test(x) ? x : trCore(x, 2); }).join('');
        if (q !== c) ch = true;
        return lead + q + tail;
      });
      if (ch) t = arrow.join('');
    }
    if (t === core && core.indexOf('\n') > 0) {
      var parts = core.split('\n'), any = false;
      parts = parts.map(function (p) { var q = p.trim() ? trCore(p.trim(), 1) : p; if (q !== p.trim()) any = true; return q; });
      if (any) t = parts.join('\n');
    }
    if (t === core) return s;
    var lead = String(s).match(/^\s*/)[0], tail = String(s).match(/\s*$/)[0];
    return lead + t + tail;
  }

  function skip(node) {
    var p = node.parentNode;
    if (!p) return true;
    var tag = p.nodeName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'NOSCRIPT') return true;
    if (p.closest && p.closest('[data-no-i18n]')) return true;
    // user-typed march names / labels are inputs, never text nodes; option labels are fine
    return false;
  }
  function doText(n) {
    var cur = n.nodeValue;
    var orig = textOrig.get(n);
    if (orig === undefined || cur !== orig.shown) orig = { src: cur };
    var shown = lang === 'en' ? orig.src : translate(orig.src);
    orig.shown = shown;
    textOrig.set(n, orig);
    if (cur !== shown) n.nodeValue = shown;
  }
  function doAttr(el, attr) {
    var cur = el.getAttribute(attr);
    if (cur == null) return;
    var map = attrOrig.get(el); if (!map) { map = {}; attrOrig.set(el, map); }
    var orig = map[attr];
    if (!orig || cur !== orig.shown) orig = { src: cur };
    var shown = lang === 'en' ? orig.src : translate(orig.src);
    orig.shown = shown; map[attr] = orig;
    if (cur !== shown) el.setAttribute(attr, shown);
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (!skip(root)) doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var n; while ((n = w.nextNode())) if (!skip(n)) doText(n);
    var els = root.nodeType === 1 ? [root] : [];
    els = els.concat(Array.prototype.slice.call(root.querySelectorAll('[placeholder],[title],[aria-label]')));
    els.forEach(function (el) {
      if (el.closest && el.closest('[data-no-i18n]')) return;
      ['placeholder', 'title', 'aria-label'].forEach(function (a) { if (el.hasAttribute(a)) doAttr(el, a); });
    });
    // default march names shown inside inputs ("Filler 1") — only while unchanged by the user
    Array.prototype.slice.call((root.querySelectorAll ? root : document).querySelectorAll('input[data-m="label"]')).forEach(function (inp) {
      if (/^Filler \d+$/.test(inp.defaultValue || '') || /^Filler \d+$/.test(inp.getAttribute('value') || '')) {
        var src = inp.getAttribute('data-i18n-src') || inp.getAttribute('value');
        inp.setAttribute('data-i18n-src', src);
        var want = lang === 'en' ? src : translate(src);
        if (inp.value === src || inp.value === inp.getAttribute('data-i18n-shown')) { inp.value = want; inp.setAttribute('data-i18n-shown', want); }
      }
    });
  }
  function applyAll() {
    applying = true;
    try {
      walk(document.body);
      document.title = lang === 'en' ? (document.documentElement.getAttribute('data-title-src') || document.title) : translate(document.documentElement.getAttribute('data-title-src') || document.title);
      var rtl = lang === 'ar';
      document.documentElement.setAttribute('dir', rtl ? 'rtl' : 'ltr');
      document.documentElement.setAttribute('lang', lang);
    } finally { applying = false; }
  }

  var pending = false;
  var obs = new MutationObserver(function (muts) {
    if (applying || lang === 'en' || pending) return;
    pending = true;
    Promise.resolve().then(function () {
      pending = false;
      applying = true;
      try { muts.forEach(function (m) {
        if (m.type === 'characterData') { if (!skip(m.target)) doText(m.target); }
        else if (m.type === 'attributes') doAttr(m.target, m.attributeName);
        else Array.prototype.forEach.call(m.addedNodes, walk);
      }); } finally { applying = false; }
    });
  });

  function setLang(code, save) {
    if (!supported(code)) code = 'en';
    loadPack(code, function () {
      lang = code; usePack(code);
      if (save) { try { localStorage.setItem(KEY, code); } catch (e) {} }
      applyAll();
      var sel = document.getElementById('lang-select'); if (sel && sel.value !== code) sel.value = code;
    });
  }

  function addPicker() {
    var host = document.querySelector('header.top');
    if (!host || document.getElementById('lang-select')) return;
    var box = document.createElement('label');
    box.className = 'langpick'; box.setAttribute('data-no-i18n', '');
    var sel = document.createElement('select'); sel.id = 'lang-select'; sel.setAttribute('aria-label', 'Language / اللغة');
    LANGS.forEach(function (l) { var o = document.createElement('option'); o.value = l[0]; o.textContent = l[0] === 'en' ? l[1] : l[1] + (l[0] === 'ar' ? '' : ''); sel.appendChild(o); });
    var icon = document.createElement('span'); icon.textContent = '🌐'; icon.setAttribute('aria-hidden', 'true');
    box.appendChild(icon); box.appendChild(sel);
    host.appendChild(box);
    sel.value = lang;
    sel.addEventListener('change', function () { setLang(sel.value, true); });
    var css = document.createElement('style');
    css.textContent = '.langpick{display:flex;align-items:center;gap:4px;margin-inline-start:auto;font-size:1rem}' +
      '.langpick select{background:#1b2030;color:#e8ebf2;border:1px solid #2c3448;border-radius:8px;padding:6px 8px;min-height:38px;font-size:.9rem;max-width:46vw}' +
      'header.top{flex-wrap:wrap}' +
      '[dir=rtl] body{text-align:right}' +
      '[dir=rtl] .tgrid th.ty,[dir=rtl] .ltable td,[dir=rtl] .ltable th{text-align:right}' +
      '[dir=rtl] .facts{padding-left:0;padding-right:18px}' +
      '[dir=rtl] input,[dir=rtl] textarea{text-align:right}' +
      '[dir=rtl] .tgrid td input{text-align:center}' +
      '[dir=rtl] .march input,[dir=rtl] #ref-tiles,[dir=rtl] #ref-time{direction:ltr;text-align:right}';
    document.head.appendChild(css);
  }

  // dialogs / toasts
  var _confirm = window.confirm, _prompt = window.prompt;
  window.confirm = function (m) { return _confirm.call(window, lang === 'en' ? m : translate(m)); };
  window.prompt = function (m, d) { return _prompt.call(window, lang === 'en' ? m : translate(m), d); };

  function init() {
    document.documentElement.setAttribute('data-title-src', document.title);
    var q = null; try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    if (q && supported(q)) { try { localStorage.setItem(KEY, q); } catch (e) {} }
    var s = stored();
    lang = s && supported(s) ? s : (s ? 'en' : deviceLang());
    addPicker();
    obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
    setLang(lang, false);
  }
  window.OnlyLordsI18n = { set: function (c) { setLang(c, true); }, get: function () { return lang; }, t: translate, langs: LANGS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
