import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('swap sides keeps defender hero grade and rank instead of restoring G5', () => {
  assert.match(app, /var prevDefHeroes = parseDefenderHeroNames/);
  assert.match(app, /exA\.heroes = prevAtkHeroes\.map\(defenderHeroText\)/);
  assert.match(app, /lineupFromHeroNames\(prevDefHeroes\)/);
  assert.equal(app.includes('prevDefHeroNames'), false);
});
