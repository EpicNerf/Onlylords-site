import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
test('defender hero audit and Discord copy show the grade that was sent', () => {
  assert.equal(app.includes('Defender heroes sent (G5):'), false);
  assert.match(app, /function defenderHeroLabel/);
  assert.match(app, /Defender heroes sent: ' \+ defH\.map\(defenderHeroLabel\)/);
  assert.match(app, /Defender heroes: ' \+ lastRunMeta\.opts\.defender\.heroes\.map\(defenderHeroLabel\)/);
});
