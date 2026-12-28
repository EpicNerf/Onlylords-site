import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('logged reports save the attacker hero roster and lineup, and loading restores them', () => {
  assert.match(app, /extras: clone\(state\.extras\), rally: clone\(state\.rally\)/);
  assert.match(app, /if \(en\.simMeta\.rally && typeof en\.simMeta\.rally === 'object' && !Array\.isArray\(en\.simMeta\.rally\) && Array\.isArray\(en\.simMeta\.rally\.lineup\) && Array\.isArray\(en\.simMeta\.rally\.roster\)\) state\.rally = clone\(en\.simMeta\.rally\);/);
});
