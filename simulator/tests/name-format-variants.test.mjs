import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');

test('familiar levels in parentheses, brackets, Lv. and level: are kept', () => {
  for (const s of ['Gargantua (L5)', 'Gargantua(L5)', 'Gargantua [L5]', 'Gargantua Lv.5', 'Gargantua lv. 5', 'Gargantua level: 5', 'Gargantua [5]']) {
    assert.deepEqual(SC.parseFamiliarList(s).items, [{ name: 'Gargantua', n: 5 }], s);
    assert.deepEqual(SC.parseFamiliarList(s).unrecognized, [], s);
  }
  assert.deepEqual(SC.parseFamiliarList('Snow Beast L11').unrecognized, ['Snow Beast L11']);
  assert.deepEqual(SC.parseFamiliarList('Snow Beast (L0)').items, []);
});

test('accented Bon Appétit resolves to Bon Appeti', () => {
  assert.deepEqual(SC.parseFamiliarList('Bon Appétit L3').items, [{ name: 'Bon Appeti', n: 3 }]);
});

test('slash, ampersand, and plus separate familiar and defender hero lists', () => {
  assert.deepEqual(SC.parseFamiliarList('Blackwing / Frostwing & Gargantua L5 + Yeti').items, [
    { name: 'Blackwing', n: 10 }, { name: 'Frostwing', n: 10 }, { name: 'Gargantua', n: 5 }, { name: 'Yeti', n: 10 }
  ]);
  const h = SC.parseHeroList('Watcher G4 / Snow Queen G2 & Rose Knight + Child of Light', 5);
  assert.deepEqual(h.items.map((x) => [x.name, x.grade]), [['Watcher', 4], ['Snow Queen', 2], ['Rose Knight', 5], ['Child of Light', 5]]);
  assert.deepEqual(h.unrecognized, []);
});

test('defender hero grades in parentheses and hero level suffixes keep the hero', () => {
  assert.deepEqual(SC.parseHeroList('Rose Knight (G3)', 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight Lv 60', 5).items, [{ name: 'Rose Knight', grade: 5, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight level 45 G3', 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight Lv.60 (G2)', 5).items, [{ name: 'Rose Knight', grade: 2, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight Lv 60 R4', 5).items, [{ name: 'Rose Knight', grade: 5, rank: 4 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G6', 5).unrecognized, ['Rose Knight G6']);
});

test('a level, grade, or rank split off by a comma attaches to the previous name', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua, L5').items, [{ name: 'Gargantua', n: 5 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua, Lv 5, Blackwing'), { items: [{ name: 'Gargantua', n: 5 }, { name: 'Blackwing', n: 10 }], unrecognized: [], ignored: [] });
  assert.deepEqual(SC.parseFamiliarList('Gargantua L3, L5').items, [{ name: 'Gargantua', n: 3 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L3, L5').unrecognized, ['L5']);
  assert.deepEqual(SC.parseFamiliarList('Blackwing, L11').unrecognized, ['L11']);
  assert.deepEqual(SC.parseFamiliarList('L5').unrecognized, ['L5']);
  assert.deepEqual(SC.parseHeroList('Rose Knight, G3', 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight, G3, Watcher', 5).items, [{ name: 'Rose Knight', grade: 3, rank: 8 }, { name: 'Watcher', grade: 5, rank: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight G3, R4', 5).items, [{ name: 'Rose Knight', grade: 3, rank: 4 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight, R4, G2', 5).items, [{ name: 'Rose Knight', grade: 2, rank: 4 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight, G6', 5).unrecognized, ['G6']);
});

test('hyphen, dash, underscore, dot, and prefix levels or grades are kept', () => {
  for (const s of ['Gargantua-L5', 'Gargantua–L5', 'Gargantua_L5', 'L5 Gargantua', 'Lv5 Gargantua']) {
    assert.deepEqual(SC.parseFamiliarList(s).items, [{ name: 'Gargantua', n: 5 }], s);
    assert.deepEqual(SC.parseFamiliarList(s).unrecognized, [], s);
  }
  assert.deepEqual(SC.parseFamiliarList('Snow Beast.L8').items, [{ name: 'Snow Beast', n: 8 }]);
  assert.deepEqual(SC.parseFamiliarList('L11 Gargantua').items, []);
  for (const s of ['Rose Knight-G3', 'G3 Rose Knight']) {
    assert.deepEqual(SC.parseHeroList(s).items.map((x) => [x.name, x.grade, x.rank]), [['Rose Knight', 3, 8]], s);
  }
  assert.deepEqual(SC.parseHeroList('Rose Knight G3-R4').items.map((x) => [x.name, x.grade, x.rank]), [['Rose Knight', 3, 4]]);
  assert.deepEqual(SC.parseHeroList('Rose Knight-G3-R4').items.map((x) => [x.name, x.grade, x.rank]), [['Rose Knight', 3, 4]]);
});

test('prefix rank and a slash max level are kept', () => {
  assert.deepEqual(SC.parseHeroList('R4 Rose Knight').items.map((x) => [x.name, x.grade, x.rank]), [['Rose Knight', 5, 4]]);
  assert.deepEqual(SC.parseHeroList('Rank 4 Rose Knight').items.map((x) => [x.name, x.grade, x.rank]), [['Rose Knight', 5, 4]]);
  for (const s of ['Gargantua Lv5/10', 'Gargantua 5/10', 'Gargantua L5/10']) {
    assert.deepEqual(SC.parseFamiliarList(s).items, [{ name: 'Gargantua', n: 5 }], s);
    assert.deepEqual(SC.parseFamiliarList(s).unrecognized, [], s);
  }
  assert.deepEqual(SC.parseFamiliarList('Gargantua / 10').unrecognized, ['10']);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5 / Snow Beast L8').items, [{ name: 'Gargantua', n: 5 }, { name: 'Snow Beast', n: 8 }]);
});

test('and separates familiar and defender hero lists', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua and Snow Beast').items, [{ name: 'Gargantua', n: 10 }, { name: 'Snow Beast', n: 10 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5 and Yeti').items, [{ name: 'Gargantua', n: 5 }, { name: 'Yeti', n: 10 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight and Snow Queen G2').items.map((x) => [x.name, x.grade]), [['Rose Knight', 5], ['Snow Queen', 2]]);
});

test('plus and with separate familiar and defender hero lists', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua plus Snow Beast').items, [{ name: 'Gargantua', n: 10 }, { name: 'Snow Beast', n: 10 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua with Snow Beast L8').items, [{ name: 'Gargantua', n: 10 }, { name: 'Snow Beast', n: 8 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight plus Snow Queen').items.map((x) => x.name), ['Rose Knight', 'Snow Queen']);
  assert.deepEqual(SC.parseHeroList('Rose Knight with Snow Queen G3').items.map((x) => [x.name, x.grade]), [['Rose Knight', 5], ['Snow Queen', 3]]);
});

test('pipe separates familiar and defender hero lists', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua | Yeti').items, [{ name: 'Gargantua', n: 10 }, { name: 'Yeti', n: 10 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua L5 | Yeti L3').items, [{ name: 'Gargantua', n: 5 }, { name: 'Yeti', n: 3 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua Lv5/10 | Yeti').items, [{ name: 'Gargantua', n: 5 }, { name: 'Yeti', n: 10 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua Lv5/10 | Yeti').unrecognized, []);
  assert.deepEqual(SC.parseHeroList('Rose Knight G3 | Demon Slayer G2').items.map((x) => [x.name, x.grade]), [['Rose Knight', 3], ['Demon Slayer', 2]]);
});

test('middle dot and bullet separate familiar and defender hero lists', () => {
  assert.deepEqual(SC.parseFamiliarList('Gargantua · Yeti').items, [{ name: 'Gargantua', n: 10 }, { name: 'Yeti', n: 10 }]);
  assert.deepEqual(SC.parseFamiliarList('Gargantua • Yeti L5').items, [{ name: 'Gargantua', n: 10 }, { name: 'Yeti', n: 5 }]);
  assert.deepEqual(SC.parseHeroList('Rose Knight • Snow Queen G3').items.map((x) => [x.name, x.grade]), [['Rose Knight', 5], ['Snow Queen', 3]]);
});
