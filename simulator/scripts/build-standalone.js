#!/usr/bin/env node
// Builds onlylords-phase1-standalone.html: one file with CSS + JS inlined (open straight from a phone).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
html = html.replace('<link rel="stylesheet" href="./styles.css">', () => '<style>\n' + css + '\n</style>');
for (const f of ['js/battle-engine.js', 'js/presets.js', 'js/heroes.js', 'js/lords-sim-client.js', 'js/app.js', 'js/wonder-squad-engine.js', 'js/wonder-claims.js', 'js/wonder-ui.js', 'js/i18n.js']) {
  const js = fs.readFileSync(path.join(root, f), 'utf8').replace(/<\/script/gi, '<\\/script');
  const tag = '<script src="./' + f + '"></' + 'script>';
  if (!html.includes(tag)) throw new Error('missing ' + tag);
  html = html.replace(tag, () => '<script>\n' + js + '\n<\/script>');
}
const out = path.join(root, 'onlylords-phase1-standalone.html');
fs.writeFileSync(out, html);
console.log('wrote', out, html.length, 'bytes');
