import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const H = require(path.join(ROOT, 'js', 'heroes.js'));

function makeMinimalDom(initialLang = 'en', initialHash = '') {
  const attrs = { lang: 'en', dir: 'ltr' };
  const styleNodes = [];
  const scriptNodes = [];
  const selectEl = { id: '', value: '', options: [], attrs: {}, listeners: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    hasAttribute(k) { return k in this.attrs; },
    appendChild(o) { this.options.push(o); return o; },
    addEventListener(ev, fn) { this.listeners[ev] = fn; }
  };
  const headerTop = { children: [], appendChild(c) { this.children.push(c); return c; } };
  const textareaNode = {
    nodeType: 1, nodeName: 'TEXTAREA', id: 'profile-paste',
    value: '{"version":1,"stats":{},"heroes":[]}',
    attrs: { placeholder: '{"version":1}' },
    closest() { return null; },
    hasAttribute(k) { return k in this.attrs; },
    getAttribute(k) { return this.attrs[k] ?? null; },
    setAttribute(k, v) { this.attrs[k] = String(v); }
  };
  const textNodeInTextarea = { nodeType: 3, nodeValue: textareaNode.value, parentNode: textareaNode };
  const titleNode = { nodeType: 3, nodeValue: 'Simulator', parentNode: { nodeName: 'BUTTON', closest() { return null; } } };
  const textNodes = [titleNode, textNodeInTextarea];

  const doc = {
    readyState: 'complete',
    title: 'OnlyLords — Nerf\'d Warbook · Rally Simulator',
    documentElement: {
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
    },
    head: {
      appendChild(el) {
        if (el.tagName === 'SCRIPT') {
          scriptNodes.push(el);
          // Synchronously load the real pack file from simulator/
          const rel = el.src.replace(/^\.\//, '');
          const full = path.join(ROOT, rel);
          if (fs.existsSync(full)) {
            vm.runInContext(fs.readFileSync(full, 'utf8'), ctx);
          }
          if (typeof el.onload === 'function') el.onload();
        } else {
          styleNodes.push(el);
        }
        return el;
      }
    },
    body: {
      nodeType: 1,
      hasAttribute() { return false; },
      closest() { return null; },
      querySelectorAll() { return []; },
    },
    createElement(tag) {
      const t = tag.toUpperCase();
      if (t === 'SELECT') return selectEl;
      return {
        tagName: t, className: '', textContent: '', src: '', value: '', attrs: {}, children: [],
        setAttribute(k, v) { this.attrs[k] = String(v); },
        getAttribute(k) { return this.attrs[k] ?? null; },
        appendChild(c) { this.children.push(c); return c; }
      };
    },
    createTreeWalker() {
      let i = 0;
      return { nextNode() { return i < textNodes.length ? textNodes[i++] : null; } };
    },
    querySelector(sel) { return sel === 'header.top' ? headerTop : null; },
    getElementById(id) { return (id === 'lang-select' && selectEl.id === 'lang-select') ? selectEl : null; },
    addEventListener() {},
  };

  const store = new Map();
  const win = {
    document: doc,
    navigator: { language: initialLang },
    location: { search: '', hash: initialHash },
    localStorage: {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
    },
    NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} },
    URLSearchParams,
    confirm: (m) => m,
    prompt: (m) => m,
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'i18n.js'), 'utf8'), ctx);
  return { win, attrs, selectEl, titleNode, textNodeInTextarea, textareaNode };
}

test('language picker puts Arabic first and every listed non-English language has a valid pack', () => {
  const { win, selectEl } = makeMinimalDom('en-US');
  const langs = win.OnlyLordsI18n.langs;
  assert.equal(langs[0][0], 'ar', 'Arabic must be first in LANGS');
  assert.equal(langs[0][1], 'العربية');
  assert.equal(selectEl.options[0].value, 'ar', 'Arabic must be first <option> in picker');
  assert.equal(langs.length, 16, '16 languages (Arabic + English + 14 packs)');

  for (const [code] of langs) {
    if (code === 'en') continue;
    const packPath = path.join(ROOT, 'js', 'i18n', code.toLowerCase() + '.js');
    assert.ok(fs.existsSync(packPath), 'missing pack ' + packPath);
    const packCtx = vm.createContext({ window: {} });
    vm.runInContext(fs.readFileSync(packPath, 'utf8'), packCtx);
    const dict = packCtx.window.OnlyLordsI18nPacks[code];
    assert.ok(dict && typeof dict === 'object', 'pack did not register code ' + code);
    assert.ok(Object.keys(dict).length >= 250, 'pack ' + code + ' has too few keys');
  }
});

test('switching to Arabic enables RTL, translates UI, and leaves Scout profile import untouched', () => {
  const sampleProfile = {
    version: 1,
    stats: { typed: { inf: { atk: 500, def: 300, hp: 400 }, rng: { atk: 500, def: 300, hp: 400 }, cav: { atk: 800, def: 350, hp: 500 } }, army: { atk: 120, def: 80, hp: 100 } },
    heroes: [{ name: 'Lore Weaver', grade: 'gold', armament: [{ label: 'Cav ATK', value: 12.5 }] }]
  };
  const encoded = '#profile=' + Buffer.from(JSON.stringify(sampleProfile), 'utf8').toString('base64url');
  const { win, attrs, titleNode, textNodeInTextarea } = makeMinimalDom('en-US', encoded);

  assert.equal(attrs.dir, 'ltr');
  assert.equal(attrs.lang, 'en');

  // Switch to Arabic
  win.OnlyLordsI18n.set('ar');
  assert.equal(attrs.dir, 'rtl', 'Arabic must set dir="rtl"');
  assert.equal(attrs.lang, 'ar', 'Arabic must set lang="ar"');
  assert.equal(titleNode.nodeValue, 'المحاكي', 'UI label translated to Arabic');
  assert.equal(textNodeInTextarea.nodeValue, '{"version":1,"stats":{},"heroes":[]}', 'profile textarea must not be mutated');
  assert.equal(win.location.hash, encoded, '#profile= hash must not be touched');

  // Verify Scout profile import still decodes cleanly after language switch
  const parsed = H.parseProfileHash(win.location.hash);
  assert.equal(parsed.heroes.length, 1);
  assert.equal(parsed.heroes[0].name, 'Lore Weaver');
  assert.equal(parsed.heroes[0].grade, 5);
  assert.equal(parsed.heroes[0].armament.totals['Cav ATK'], 12.5);

  // Switch back to English
  win.OnlyLordsI18n.set('en');
  assert.equal(attrs.dir, 'ltr');
  assert.equal(attrs.lang, 'en');
  assert.equal(titleNode.nodeValue, 'Simulator');
});

test('index.html preserves Simulator, Walk Time, Calibration, Scout profile import, Wonder (experimental), and i18n script', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const tab of ['sim', 'walk', 'calib', 'wonder']) {
    assert.ok(html.includes('data-tab="' + tab + '"'), 'missing tab ' + tab);
  }
  assert.ok(html.includes('Wonder (experimental)'), 'Wonder tab must be labeled experimental');
  assert.ok(html.includes('id="profile-paste"'), 'Scout profile import textarea must stay');
  assert.ok(html.includes('id="profile-import-file"'), 'Scout profile file upload must stay');
  assert.ok(html.includes('./js/i18n.js'), 'i18n.js script tag must be present');
});
