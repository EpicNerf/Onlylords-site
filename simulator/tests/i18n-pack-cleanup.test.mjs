import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Load i18n.js with a tiny DOM holding the given English text nodes, switch to lang, return translated texts.
function translateNodes(lang, texts) {
  const nodes = texts.map((t) => ({ nodeType: 3, nodeValue: t, parentNode: { nodeName: 'SPAN', closest() { return null; } } }));
  const selectEl = { id: '', value: '', options: [], setAttribute() {}, getAttribute() { return null; }, hasAttribute() { return false; }, appendChild(o) { this.options.push(o); }, addEventListener() {} };
  const store = new Map();
  const doc = {
    readyState: 'complete', title: 'x',
    documentElement: { setAttribute() {}, getAttribute() { return null; } },
    head: { appendChild(el) { if (el.tagName === 'SCRIPT') { const f = path.join(ROOT, el.src.replace(/^\.\//, '')); if (fs.existsSync(f)) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx); if (el.onload) el.onload(); } return el; } },
    body: { nodeType: 1, hasAttribute() { return false; }, closest() { return null; }, querySelectorAll() { return []; } },
    createElement(tag) { const t = tag.toUpperCase(); if (t === 'SELECT') return selectEl; return { tagName: t, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, children: [] }; },
    createTreeWalker() { let i = 0; return { nextNode() { return i < nodes.length ? nodes[i++] : null; } }; },
    querySelector() { return null; },
    getElementById() { return null; },
    addEventListener() {},
  };
  const win = { document: doc, navigator: { language: 'en' }, location: { search: '', hash: '' }, localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) }, NodeFilter: { SHOW_TEXT: 4 }, MutationObserver: class { observe() {} }, URLSearchParams };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'i18n.js'), 'utf8'), ctx);
  win.OnlyLordsI18n.set(lang);
  return nodes.map((n) => n.nodeValue);
}

test('i18n cleanup removes U+2581 word separators and restores placeholders', () => {
  const [walk, troops] = translateNodes('fr', ['Walk Time', '2,375,000 troops']);
  assert.ok(!walk.includes('\u2581'), 'fr Walk Time has no U+2581: ' + walk);
  assert.equal(walk, 'Heure de marche');
  assert.ok(!/\{(n|s)\}/.test(troops), 'placeholder substituted: ' + troops);
  assert.match(troops, /2,375,000|\d/);
});

test('i18n cleanup restores emoji replaced by U+2047 and fixes placeholder indexes in German', () => {
  const [def] = translateNodes('es', ['🛡 Defender']);
  assert.ok(def.startsWith('🛡'), 'emoji restored: ' + def);
  assert.ok(!def.includes('\u2047'));
  const [de] = translateNodes('de', ['2,375,000 troops']);
  assert.ok(!de.includes('{n}'), 'German placeholder substituted: ' + de);
  assert.match(de, /Truppen/);
});

test('i18n cleanup drops garbage entries so English shows, and applies hand fixes', () => {
  const [sim] = translateNodes('tr', ['Simulator']);
  assert.equal(sim, 'Simulator', 'Turkish repeated-word garbage falls back to English');
  const [ko] = translateNodes('ko', ['Simulator']);
  assert.equal(ko, '시뮬레이터');
  const [ar] = translateNodes('ar', ['Simulator']);
  assert.equal(ar, 'المحاكي', 'Arabic pack unchanged');
});
