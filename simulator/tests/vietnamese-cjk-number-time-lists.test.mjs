import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SC = require('../js/lords-sim-client.js');
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const body = app.slice(app.indexOf('function parseNum'), app.indexOf('function getPath'));
const { parseNum, isNumericEntry } = new Function(body + '; return { parseNum, isNumericEntry };')();
const timeBody = app.slice(app.indexOf('function parseTime'), app.indexOf('function getPath'));
const { parseTime } = new Function(timeBody + '; return { parseTime };')();

test('Vietnamese, Thai, Arabic, Chinese, Korean, and other million and thousand words are read', () => {
  const cases = [
    ['1,5 triệu', 1500000], ['800 nghìn', 800000], ['800 ngàn', 800000],
    ['1.5 ล้าน', 1500000], ['800 พัน', 800000], ['2 แสน', 200000],
    ['1.5 مليون', 1500000], ['800 ألف', 800000],
    ['1.5百万', 1500000], ['3千万', 30000000], ['1.5億', 150000000], ['800千', 800000], ['150万', 1500000],
    ['1.5백만', 1500000], ['1.5억', 150000000], ['800천', 800000], ['2만', 20000],
    ['2 jt', 2000000], ['800 Tsd.', 800000], ['1.5 milionu', 1500000], ['800 tisíc', 800000],
    ['1.5 мільйона', 1500000], ['800 тисяч', 800000],
  ];
  for (const [text, want] of cases) {
    assert.equal(isNumericEntry(text), true, text);
    assert.equal(parseNum(text), want, text);
  }
  assert.equal(parseNum('800 mil'), 800000000);
  assert.equal(isNumericEntry('abc'), false);
});

test('Vietnamese, Thai, Arabic, Japanese, Korean, and Chinese walk times are read', () => {
  assert.equal(parseTime('1 phút'), 60);
  assert.equal(parseTime('2 phút 30 giây'), 150);
  assert.equal(parseTime('1 phút và 30 giây'), 90);
  assert.equal(parseTime('1 นาที 30 วินาที'), 90);
  assert.equal(parseTime('1 دقيقة و 30 ثانية'), 90);
  assert.equal(parseTime('1分30秒'), 90);
  assert.equal(parseTime('1小时'), 3600);
  assert.equal(parseTime('1분 30초'), 90);
  assert.equal(parseTime('1 min'), 60);
  assert.equal(parseTime('1h30'), 3630);
});

test('Vietnamese, Czech, Finnish, Nordic, Baltic, and attached Korean conjunctions separate lists', () => {
  for (const text of ['Gargantua L5 và Blackwing L3', 'Gargantua L5 a Blackwing L3', 'Gargantua L5 ja Blackwing L3', 'Gargantua L5 og Blackwing L3', 'Gargantua L5 ir Blackwing L3', 'Gargantua L5 un Blackwing L3', 'Gargantua L5와 Blackwing L3']) {
    const parsed = SC.parseFamiliarList(text);
    assert.deepEqual(parsed.items.map((item) => [item.name, item.n]), [['Gargantua', 5], ['Blackwing', 3]], text);
  }
  for (const text of ['Rose Knight G5 và Trickster G4', 'Rose Knight G5 a Trickster G4', 'Rose Knight G5와Trickster G4']) {
    const parsed = SC.parseHeroList(text);
    assert.deepEqual(parsed.items.map((item) => [item.name, item.grade]), [['Rose Knight', 5], ['Trickster', 4]], text);
  }
});

test('localized level words are read and a word ending in p is not a pact marker', () => {
  for (const text of ['Gargantua cấp 5', 'Gargantua cấp độ 5', 'Gargantua poziom 5', 'Gargantua szint 5', 'Gargantua úroveň 5', 'Gargantua nivå 5', 'Gargantua taso 5']) {
    assert.deepEqual(SC.parseFamiliarList(text).items, [{ name: 'Gargantua', n: 5 }], text);
  }
  for (const text of ['Gargantua p5', 'Gargantua P5', 'GargantuaP5', 'Gargantua pact 5']) {
    assert.deepEqual(SC.parseFamiliarList(text).items, [{ name: 'Gargantua', n: 5 }], text);
  }
  assert.deepEqual(SC.parseHeroList('Rose Knight hạng 3').items, [{ name: 'Rose Knight', grade: 5, rank: 3 }]);
});
