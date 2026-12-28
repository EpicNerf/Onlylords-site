import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('formation buttons show the BattleSimDll wedge front and redraw when the engine changes', () => {
  assert.match(app, /'<small>front: ' \+ \(\(state\.engine !== 'legacy' && SC && SC\.FORM_LAYERS && SC\.FORM_LAYERS\[fk\]\) \? SC\.FORM_LAYERS\[fk\] : f\.layers\)\[0\]/);
  assert.match(app, /Formation buttons show the engine's front line, so redraw them when the engine changes\.\s*renderSide\('attacker'\); renderSide\('defender'\);/);
});
