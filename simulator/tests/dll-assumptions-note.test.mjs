import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('BattleSimDll mode labels legacy assumption sliders as not sent to the DLL', () => {
  assert.match(app, /dll-assumptions-note/);
  assert.match(app, /are Legacy JS knobs and are not sent to BattleSimDll/);
  assert.match(app, /Castle wall and traps/);
  assert.match(app, /syncEngineUi\(\); renderParams\(\);/);
});
