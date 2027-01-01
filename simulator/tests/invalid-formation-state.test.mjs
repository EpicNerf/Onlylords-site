import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');

// Fix #27: a saved state with an unknown formation key crashed page load
// ("Cannot read properties of undefined (reading 'layers')").
test('saved state and calibration load normalize unknown formation keys', () => {
  assert.match(app, /function validFormation\(fk, fallback\)/);
  assert.match(app, /state\.attacker\.formation = validFormation\(state\.attacker\.formation, 'cav_phalanx'\)/);
  assert.match(app, /state\.defender\.formation = validFormation\(state\.defender\.formation, 'inf_phalanx'\)/);
  assert.match(app, /formation: validFormation\(en\.input\.attacker\.formation, 'cav_phalanx'\)/);
  assert.match(app, /formation: validFormation\(en\.input\.defender\.formation, 'inf_phalanx'\)/);
  const fo = app.slice(app.indexOf('function formationOrder(fk)'), app.indexOf('function formationOrder(fk)') + 300);
  assert.match(fo, /fk = validFormation\(fk, 'inf_phalanx'\)/);
});
