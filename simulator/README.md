# OnlyLords — Nerf's Warbook · Phase 1 Rally Simulator

Static web app (no build step, no server) for Lords Mobile rally planning. Mobile-first dark UI.

## Open it
- **On the phone right now:** open `onlylords-phase1-standalone.html` (one file with everything inlined). It works offline.
- **GitHub Pages:** this folder is `simulator/` in `epicnerf/Onlylords-site` → `https://epicnerf.github.io/Onlylords-site/simulator/`, linked from the welcome page. Paths are relative (`./styles.css`, `./js/…`) so they resolve under the `/Onlylords-site/simulator/` subpath.

## What's inside
| File | What it does |
|---|---|
| `js/battle-engine.js` | Transparent, deterministic battle approximation (model v1.0). Works in the browser and in Node. |
| `js/presets.js` | Eric's Cav profiles (chat 09 stats), rally/trap presets, size × ratio × tier quick-fill. |
| `js/app.js` | UI: inputs, formations, results, 1-tap formation sweeps, PNG card, calibration log, walk-time tab. |
| `tests/battle-engine.test.mjs` | Node tests (`npm test`). |
| `scripts/build-standalone.js` | Rebuilds the single-file HTML (`npm run build`). |
| `research/` | Raw Lords Mobile Wiki text used for base stats, counters and lineups. |

## Verified facts the engine uses
- Base ATK/DEF/HP/speed per troop and tier: Lords Mobile Wiki, Troop Attributes table.
- Counter triangle: **Infantry beats Ranged, Ranged beats Cavalry, Cavalry beats Infantry**; every soldier type also beats Siege (wiki Troop + Army Lineup pages; matches Eric's own correction in chat 05).
- Lineup hit order (front → back): Inf Phalanx Inf→Cav→Rng→Siege · Rng Phalanx Rng→Inf→Cav→Siege · Cav Phalanx Cav→Rng→Inf→Siege · Inf Wedge Inf+Rng→Cav→Siege · Rng Wedge Rng+Cav→Inf→Siege · Cav Wedge Cav+Inf→Rng→Siege.
- Army % stacks additively onto typed % (chat 12: 1370% + 409% = 1779%).
- 40 s battle, 1 s first attack then 3 s cooldown → 14 waves.

## Approximations (all tunable in the app's "Model Assumptions" drawer)
Counter bonus 1.5×, countered penalty 0.75×, DEF factor 4, HP weight 1.0, damage scale 1.0, morale break 100% (off), walkback warning 60%, attacker wounded 0%, infirmary beds shared proportionally. Not modeled yet: hero squad damage, wall heroes, traps/walls, familiar active skills, mana troops, rally-lead debuffs.

## Dev
```
npm test          # 11 engine tests
npm run build     # regenerate onlylords-phase1-standalone.html after editing
```
