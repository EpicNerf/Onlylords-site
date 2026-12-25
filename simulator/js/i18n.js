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
  function usePack(code) {
    dict = null; rules = [];
    var p = PACKS[code]; if (!p) return;
    dict = {};
    Object.keys(p).forEach(function (k) {
      if (/\{(n|s)\}/.test(k)) rules.push(compile(k, p[k])); else dict[k] = p[k];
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
