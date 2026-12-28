import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SC = require(path.join(ROOT, 'js', 'lords-sim-client.js'));
const P = require(path.join(ROOT, 'js', 'presets.js'));

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const app = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
const clientSrc = fs.readFileSync(path.join(ROOT, 'js', 'lords-sim-client.js'), 'utf8');
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

test('no personal names (Manuel Varela or Eric) appear in page HTML, client comments, README, or visible preset labels', () => {
  for (const [label, text] of [['index.html', html], ['app.js', app], ['lords-sim-client.js', clientSrc], ['README.md', readme]]) {
    assert.doesNotMatch(text, /\b(Manuel|Varela)\b/i, label + ' should not contain Manuel/Varela');
    assert.doesNotMatch(text, /\bEric\b/i, label + ' should not contain Eric');
  }
  for (const [key, prof] of Object.entries(P.STAT_PROFILES)) {
    assert.doesNotMatch(prof.name, /\bEric\b/i, 'STAT_PROFILES.' + key + '.name');
    assert.doesNotMatch(prof.source, /\bEric\b/i, 'STAT_PROFILES.' + key + '.source');
  }
  for (const preset of P.ARMY_PRESETS) {
    assert.doesNotMatch(preset.name, /\bEric\b/i, 'ARMY_PRESETS.' + preset.key + '.name');
  }
});

test('familiar dropdown pickers and inline warnings exist for attacker and defender with all 39 canonical familiars', () => {
  assert.equal(Array.isArray(SC.CANONICAL_FAMILIARS), true);
  assert.equal(SC.CANONICAL_FAMILIARS.length, 39);
  assert.ok(SC.CANONICAL_FAMILIARS.includes('Blackwing'));
  assert.ok(SC.CANONICAL_FAMILIARS.includes('Bon Appeti'));
  for (const side of ['attacker', 'defender']) {
    assert.match(html, new RegExp('data-fam-select="' + side + '"'));
    assert.match(html, new RegExp('data-fam-level="' + side + '"'));
    assert.match(html, new RegExp('data-fam-add="' + side + '"'));
    assert.match(html, new RegExp('data-fam-warn="' + side + '"'));
  }
  assert.match(app, /function populateFamiliarPickers\(/);
  assert.match(app, /function addPickedFamiliar\(/);
  assert.match(app, /function updateFamiliarWarnings\(/);
});

test('wonder mode note explains identical Field combat math without faking engine behavior', () => {
  assert.match(html, /id="wonder-mode-note"/);
  assert.match(html, /<option value="wonder">Wonder \(Field combat math\)<\/option>/);
  assert.match(app, /var wonderNote = \$\('#wonder-mode-note'\);/);
});

test('mobile CSS places troops/sides above Heroes & Armaments', () => {
  assert.match(css, /@media \(max-width: 899px\)[\s\S]*#tab-sim\.active > \.sides \{ order: 1; \}[\s\S]*#tab-sim\.active > #heroes-panel \{ order: 2; \}/);
});
