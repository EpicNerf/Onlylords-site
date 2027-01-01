import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');

// Regression guard for Fix #25: Swap sides must move the attacker lineup to the defender hero
// list AND move the old defender heroes into the attacker lineup. The previous code left the
// attacker lineup in place and dropped the old defender heroes.
test('swap sides exchanges attacker lineup with defender heroes', () => {
  const start = app.indexOf("$('#swap-sides').addEventListener");
  assert.ok(start > 0, 'swap handler present');
  const body = app.slice(start, app.indexOf('Sides swapped', start));
  assert.match(body, /prevDefHeroes\s*=\s*parseDefenderHeroNames\(exD\.heroes/);
  assert.match(body, /state\.rally\.lineup\s*=\s*lineupFromHeroNames\(prevDefHeroes\)/);
  assert.match(body, /exA\.heroes\s*=\s*prevAtkHeroes\.map/);
  assert.doesNotMatch(body, /atkHeroNames\s*\|\|\s*prevDefHeroes/);
  assert.match(app, /function lineupFromHeroNames\(names\)/);
});
