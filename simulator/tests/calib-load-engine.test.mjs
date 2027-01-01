import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('Load into simulator restores the engine saved with the calibration report', () => {
  assert.match(app, /if \(en\.simMeta\.engine === 'legacy' \|\| en\.simMeta\.engine === 'lordssim'\) state\.engine = en\.simMeta\.engine;/);
});
