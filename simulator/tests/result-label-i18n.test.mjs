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

const LABELS = ['🏥 Infirmary overflow', 'Def wounded', 'Def reds (dead)', 'Attacker losses', 'Defender losses', '🖼 Result card PNG', '📋 Copy for Discord', '📓 Log real report', 'overflow past infirmary', '800,000 open beds', 'Attacker wounded', 'Attacker dead'];
const NON_AR = ['es', 'ru', 'nl', 'zh-CN', 'zh-TW', 'ja', 'ko', 'fr', 'de', 'pt', 'it', 'tr', 'vi', 'th'];

test('result labels stay English in every non-Arabic pack', () => {
  for (const lang of NON_AR) {
    const out = translateNodes(lang, LABELS);
    out.forEach((v, i) => assert.equal(v, LABELS[i], lang + ' label ' + JSON.stringify(LABELS[i]) + ' -> ' + JSON.stringify(v)));
  }
});

test('Arabic keeps its own result-label translations', () => {
  const out = translateNodes('ar', ['Def wounded', 'Attacker losses', 'Defender losses']);
  assert.equal(out[0], 'جرحى المدافع');
  assert.equal(out[1], 'خسائر المهاجم');
  assert.equal(out[2], 'خسائر المدافع');
});

const TABLE_LABELS = ['Wounded (infirmary)', 'Reds (dead)', 'Atk left', 'Def left', '🏥 500,000 beds left', '1.3% of 2.38M', 'Counter Advantage: Cavalry vs Infantry front', 'Countered: Infantry vs Cavalry front', 'Neutral: Infantry vs Infantry front', 'Mixed Front · Ranged vs Inf+Rng front', 'Type', 'Total', 'Defender losses by tier'];

test('result table headers, beds left, loss share, and counter badges stay English outside Arabic', () => {
  for (const lang of NON_AR) {
    const out = translateNodes(lang, TABLE_LABELS);
    out.forEach((v, i) => assert.equal(v, TABLE_LABELS[i], lang + ' label ' + JSON.stringify(TABLE_LABELS[i]) + ' -> ' + JSON.stringify(v)));
  }
});

test('Arabic keeps its own translations for table headers and counter badges', () => {
  const out = translateNodes('ar', ['Atk left', 'Def left', 'Wounded (infirmary)', 'Counter Advantage: Cavalry vs Infantry front']);
  assert.equal(out[0], 'المتبقي للمهاجم');
  assert.equal(out[1], 'المتبقي للمدافع');
  assert.equal(out[2], 'الجرحى (المستشفى)');
  assert.equal(out[3], 'أفضلية: الفرسان ضد المشاة في الأمام');
});

const WALK_LABELS = ['March', 'Clear', '+ Add march', 'Name', 'Tiles', 'Walk time', 'sec/tile', '× ref', 'Read', 'Filler 1', 'T5 Infantry (speed 27)', 'T4 Infantry', 'T5 Cavalry (speed 17)', 'T3 Siege (speed 18)', '≈ speed 19.4: T5 Ranged or T4 Infantry', 'Faster than Inf → Cav/Rng tell', 'Inf speed or slower', '≥1.4× slower — likely carries Inf/slow buffer', 'Similar speed', 'Fastest'];

test('walk tab headers, troop speed options, and march reads stay English outside Arabic', () => {
  for (const lang of NON_AR) {
    const out = translateNodes(lang, WALK_LABELS);
    out.forEach((v, i) => assert.equal(v, WALK_LABELS[i], lang + ' label ' + JSON.stringify(WALK_LABELS[i]) + ' -> ' + JSON.stringify(v)));
  }
});

test('Arabic keeps its own walk tab translations', () => {
  const out = translateNodes('ar', ['March', 'Clear', 'T5 Infantry (speed 27)', '≈ speed 19.4: T5 Ranged or T4 Infantry']);
  assert.equal(out[0], 'المسير');
  assert.equal(out[1], 'مسح');
  assert.equal(out[2], 'مشاة T5 (السرعة 27)');
  assert.equal(out[3], '≈ السرعة 19.4: رماة T5 أو مشاة T4');
});

const CALIB_LABELS = ['⬇ Export JSON', '⬆ Import JSON', 'Clear log', '↻ Re-score with Legacy JS settings', 'Calibration Log', 'Log the real battle report', 'Walkback / attacker lost', 'Defender losses (total)'];

test('calibration buttons and log dialog labels stay English outside Arabic', () => {
  for (const lang of NON_AR) {
    const out = translateNodes(lang, CALIB_LABELS);
    out.forEach((v, i) => assert.equal(v, CALIB_LABELS[i], lang + ' label ' + JSON.stringify(CALIB_LABELS[i]) + ' -> ' + JSON.stringify(v)));
  }
});

test('Arabic keeps its own calibration button translations', () => {
  const out = translateNodes('ar', ['⬇ Export JSON', '⬆ Import JSON', 'Clear log']);
  assert.deepEqual(out, ['⬇ تصدير JSON', '⬆ استيراد JSON', 'مسح السجل']);
});

test('Formation heading stays English outside Arabic and keeps Arabic translation', () => {
  for (const lang of NON_AR) assert.equal(translateNodes(lang, ['Formation'])[0], 'Formation', lang);
  assert.equal(translateNodes('ar', ['Formation'])[0], 'التشكيل');
});

const PRESET_LABELS = [
  'Inf Trap 2M (Inf Phalanx)', 'Ranged Trap 2M (Ranged Phalanx)', 'Cav Trap 2M (Cav Phalanx)', '424 Trap 2M (Cav Wedge)',
  'Inf Trap 2M (Inf Phalanx) (as attacker)', 'Ranged Trap 2M (Ranged Phalanx) (as attacker)', 'Cav Trap 2M (Cav Phalanx) (as attacker)', '424 Trap 2M (Cav Wedge) (as attacker)',
  'Example trap (400% all) — replace with scout', 'Example mid account (250% all)',
  'Pure Inf', 'Pure Ranged', 'Pure Cav', 'Tier mix', 'Clear troops', 'Fill troops',
  'Army', 'Skins', 'Artifacts', 'Familiars', '🏥 Infirmary', 'Infirmary capacity', 'Infirmary bed priority'
];

test('army preset, quick-fill, and bonus labels stay English outside Arabic', () => {
  for (const lang of NON_AR) {
    const out = translateNodes(lang, PRESET_LABELS);
    out.forEach((v, i) => assert.equal(v, PRESET_LABELS[i], lang + ' ' + JSON.stringify(PRESET_LABELS[i]) + ' -> ' + JSON.stringify(v)));
  }
});

test('Arabic still translates army preset and infirmary labels', () => {
  const labels = ['Cav Trap 2M (Cav Phalanx)', 'Pure Cav', 'Army', 'Infirmary capacity'];
  const out = translateNodes('ar', labels);
  out.forEach((v, i) => assert.notEqual(v, labels[i], 'ar kept English for ' + labels[i]));
});

const CONTROL_LABELS = ['High tiers first', 'Proportional across tiers', '— pick a preset —', '🛡 Defender', '🗡 Attacker / Rally', 'Blank (0%)'];

test('infirmary priority, preset prompt, and side headings stay English outside Arabic', () => {
  for (const lang of NON_AR) {
    const out = translateNodes(lang, CONTROL_LABELS);
    out.forEach((v, i) => assert.equal(v, CONTROL_LABELS[i], lang + ' ' + JSON.stringify(CONTROL_LABELS[i]) + ' -> ' + JSON.stringify(v)));
  }
});

test('Arabic still translates high tiers first and defender heading', () => {
  const labels = ['High tiers first', '🛡 Defender'];
  const out = translateNodes('ar', labels);
  out.forEach((v, i) => assert.notEqual(v, labels[i], 'ar kept English for ' + labels[i]));
});
