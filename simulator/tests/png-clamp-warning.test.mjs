import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('PNG result card includes the BattleSimDll troop and trap cap warnings', () => {
  const start = app.indexOf('function drawCard(');
  const end = app.indexOf('function exportPng(');
  assert.ok(start > 0 && end > start);
  const card = app.slice(start, end);
  assert.match(card, /r\.clampedTroops/);
  assert.match(card, /r\.clampedTraps/);
  assert.match(card, /20M\/cell cap/);
  assert.match(card, /20M\/trap-slot cap/);
});
