import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('legacy results say when a selected Castle or Wonder mode was not applied', () => {
  assert.match(app, /mode: state\.battleMode \|\| 'campo'/);
  assert.match(app, /id="legacy-mode-note"/);
  assert.match(app, /Legacy JS estimate does not use battle mode, the wall, or traps/);
  assert.match(app, /legacy estimate, ' \+ modeLabel\(copyLegacyMode\) \+ ' not applied/);
});
