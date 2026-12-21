# OnlyLords — Nerf'd Warbook · Rally Simulator

Static web app (no build step, no server) for Lords Mobile rally planning. Mobile-first dark UI. Phase 2 adds Eric's 2026 leader-deployed stat presets, the 569 and 20/30/50 ratio presets, and an attacker wounded/dead estimate.

## Open it
- **GitHub Pages:** this folder is `simulator/` in `EpicNerf/Onlylords-site` → `https://epicnerf.github.io/Onlylords-site/simulator/`, linked from the welcome page. Paths are relative (`./styles.css`, `./js/…`, `./assets/…`) so they resolve under the `/Onlylords-site/simulator/` subpath.
- **One file:** `npm run build` writes `onlylords-phase1-standalone.html` with CSS and JS inlined. Images stay in `assets/` next to that file.

The root `index.html` welcome page is unchanged.

## What's inside
| File | What it does |
|---|---|
| `js/battle-engine.js` | Transparent, deterministic battle approximation (model v1.1). Works in the browser and in Node. |
| `js/presets.js` | Sep 2026 mix (default), Jun 2026 Cav blast, neutral/equal, older Cav profiles, and Inf : Rng : Cav ratios including 569 and 20/30/50. |
| `js/heroes.js` | Scout v1.6.13 profile import, per-hero Armament stats, 5-hero lineup bonuses, and lineup optimizer. |
| `js/app.js` | UI: one-tap stat presets, formations, wounded/dead results, Heroes & Armaments, calibration log, walk-time tab. |
| `assets/` | Nerf'd Warbook logo and banner, sized for the simulator header. |
| `tests/battle-engine.test.mjs` | Node tests (`npm test`). |
| `tests/heroes-armaments.test.mjs` | Scout profile import, Armament totals, Eric’s mix-hero scenario, and lineup optimizer. |
| `scripts/build-standalone.js` | Rebuilds the single-file HTML (`npm run build`). |

## Verified facts the engine uses
- Base ATK/DEF/HP/speed per troop and tier: Lords Mobile Wiki, Troop Attributes table.
- Counter triangle: **Infantry beats Ranged, Ranged beats Cavalry, Cavalry beats Infantry**; every soldier type also beats Siege.
- Lineup hit order (front → back): Inf Phalanx Inf→Cav→Rng→Siege · Rng Phalanx Rng→Inf→Cav→Siege · Cav Phalanx Cav→Rng→Inf→Siege · Inf Wedge Inf+Rng→Cav→Siege · Rng Wedge Rng+Cav→Inf→Siege · Cav Wedge Cav+Inf→Rng→Siege.
- Army % stacks additively onto typed % (1370% + 409% = 1779%).
- 40 s battle, 1 s first attack then 3 s cooldown → 14 waves.
- Attacker casualty split defaults to **60% wounded / 40% dead**, from two real rally reports (225,600 / 150,400 and 808,792 / 548,169 ≈ 59.6 / 40.4). Wonder and Castle rallies are not a separate measurement. This is an estimate, not IGG's formula.
- Default attacker preset is **Nerf's Mix (Sep 2026, Leader Deployed)**. Ratios are labeled **Inf : Rng : Cav**. 569 is 5:6:9 (25% / 30% / 45%).

## Approximations (all tunable in the app's "Model Assumptions" drawer)
Counter bonus 1.5×, countered penalty 0.75×, DEF factor 4, HP weight 1.0, damage scale 1.0, morale break 100% (off), walkback warning 60%, attacker wounded 60%, infirmary beds shared proportionally. Not modeled: hero squad damage, wall heroes, traps/walls, familiar active skills, mana troops, rally-lead debuffs.

## Dev
```
npm test          # engine + heroes/armaments tests
npm run build     # regenerate the standalone HTML after editing
```
