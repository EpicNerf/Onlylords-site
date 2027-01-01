import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('damaged calibration storage is filtered before the Calibration tab renders', () => {
  const body = app.slice(app.indexOf('function calib()'), app.indexOf('function setCalib'));
  assert.match(body, /if \(!Array\.isArray\(raw\)\) return \[\];/);
  assert.match(body, /x\.input\.attacker\.troops && x\.input\.defender && x\.input\.defender\.troops/);
  assert.match(body, /a\[k\] < 0/);
});

test('loading a calibration report ignores damaged saved metadata and repairs troop tiers', () => {
  assert.match(app, /metaExtras\.attacker && typeof metaExtras\.attacker === 'object'/);
  assert.match(app, /\['campo', 'castillo', 'wonder'\]\.indexOf\(en\.simMeta\.mode\) >= 0\) state\.battleMode = en\.simMeta\.mode;/);
  assert.match(app, /Array\.isArray\(en\.simMeta\.rally\.lineup\) && Array\.isArray\(en\.simMeta\.rally\.roster\)/);
  const load = app.slice(app.indexOf('data-load'), app.indexOf("\$\('\.tab\[data-tab=sim\]'\)\.click\(\); run\(true\);"));
  assert.match(load, /repairSides\(\);/);
});
