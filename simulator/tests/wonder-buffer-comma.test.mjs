import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../js/wonder-ui.js', import.meta.url), 'utf8');
const start = src.indexOf('function parseBuf');
const end = src.indexOf('function readInputs');
assert.ok(start >= 0 && end > start, 'parseBuf present');
const parseBuf = new Function(src.slice(start, end) + '; return parseBuf;')();

test('wonder buffer counts keep thousands commas', () => {
  assert.deepEqual(parseBuf('inf:50,000:T4'), { inf: { count: 50000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:50000:T4'), { inf: { count: 50000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:50,000:T4, rng:10,000:T2'), {
    inf: { count: 50000, tier: 4 },
    rng: { count: 10000, tier: 2 }
  });
});

test('wonder buffer counts accept k and m suffixes', () => {
  assert.deepEqual(parseBuf('inf:50k:T4'), { inf: { count: 50000, tier: 4 } });
  assert.deepEqual(parseBuf('cav:1.5m:T5'), { cav: { count: 1500000, tier: 5 } });
});

test('wonder buffer entries can be separated by semicolons', () => {
  assert.deepEqual(parseBuf('inf:50000:T4; rng:20000:T1'), {
    inf: { count: 50000, tier: 4 },
    rng: { count: 20000, tier: 1 }
  });
  assert.deepEqual(parseBuf('inf:50,000:T4; rng:20,000:T1'), {
    inf: { count: 50000, tier: 4 },
    rng: { count: 20000, tier: 1 }
  });
});

test('wonder buffers accept spaced counts and slash, pipe, or ampersand separators', () => {
  assert.deepEqual(parseBuf('inf:50 000:T4'), { inf: { count: 50000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:50_000:T4'), { inf: { count: 50000, tier: 4 } });
  const both = { inf: { count: 50000, tier: 4 }, rng: { count: 20000, tier: 1 } };
  assert.deepEqual(parseBuf('inf:50000:T4 / rng:20000:T1'), both);
  assert.deepEqual(parseBuf('inf:50000:T4 | rng:20000:T1'), both);
  assert.deepEqual(parseBuf('inf:50000:T4 & rng:20000:T1'), both);
});

test('a trailing comma does not drop wonder buffers', () => {
  assert.deepEqual(parseBuf('inf:50000:T4,'), { inf: { count: 50000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:50,000:T4,'), { inf: { count: 50000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:50,000:T4, rng:20,000:T1'), {
    inf: { count: 50000, tier: 4 },
    rng: { count: 20000, tier: 1 }
  });
});

test('wonder buffer counts accept apostrophe thousands separators', () => {
  assert.deepEqual(parseBuf("inf:1'200'000:T4"), { inf: { count: 1200000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:1\u2019200\u2019000:T4'), { inf: { count: 1200000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:50,000:T4'), { inf: { count: 50000, tier: 4 } });
});

test('wonder buffer counts accept European grouping and non-ASCII digits', () => {
  assert.deepEqual(parseBuf('inf:1.200.000:T4'), { inf: { count: 1200000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:1.200,000:T4'), { inf: { count: 1200, tier: 4 } });
  assert.deepEqual(parseBuf('inf:１２３４５６:T4'), { inf: { count: 123456, tier: 4 } });
  assert.deepEqual(parseBuf('inf:١٢٣٤٥٦:T4'), { inf: { count: 123456, tier: 4 } });
  assert.deepEqual(parseBuf('inf:50,000:T4'), { inf: { count: 50000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:1,5k:T4'), { inf: { count: 1500, tier: 4 } });
});

test('wonder buffer counts accept a leading plus', () => {
  assert.deepEqual(parseBuf('inf:+50000:T4'), { inf: { count: 50000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:\uff0b50000:T4'), { inf: { count: 50000, tier: 4 } });
  assert.deepEqual(parseBuf('inf:50000:T4'), { inf: { count: 50000, tier: 4 } });
});
