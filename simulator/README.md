# OnlyLords — Nerf'd Warbook · Rally Simulator

Static web app for Lords Mobile rally planning. Mobile-first dark UI. Combat outcomes default to IGG `BattleSimDll.dll`, hosted at `https://onlylords-sim-engine.fly.dev`. The old JS model remains an explicitly labeled offline estimate. Phase 2 adds Nerf's 2026 leader-deployed stat presets, the 569 and 20/30/50 ratio presets, and an attacker wounded/dead estimate.

## Open it
- **GitHub Pages:** this folder is `simulator/` in `EpicNerf/Onlylords-site` → `https://epicnerf.github.io/Onlylords-site/simulator/`, linked from the welcome page. Paths are relative (`./styles.css`, `./js/…`, `./assets/…`) so they resolve under the `/Onlylords-site/simulator/` subpath.
- **One file:** `npm run build` writes `onlylords-phase1-standalone.html` with CSS and JS inlined. Images stay in `assets/` next to that file.

The root `index.html` welcome page is unchanged.

## What's inside
| File | What it does |
|---|---|
| `js/lords-sim-client.js` | Browser/Node client for the live BattleSimDll server. Maps OnlyLords inputs to `/api/simulate` and converts DLL totals into the simulator result shape. |
| `js/battle-engine.js` | Legacy JS battle approximation (model v1.1). Used only when the visitor explicitly selects the offline estimate. |
| `js/presets.js` | Sep 2026 mix (default), Jun 2026 Cav blast, neutral/equal, older Cav profiles, and Inf : Rng : Cav ratios including 569 and 20/30/50. |
| `js/heroes.js` | Scout v1.6.13 profile import, per-hero Armament stats, 5-hero lineup bonuses, and lineup optimizer. Imported Armaments accept Scout `lines`/`totals` plus `{label, value}` rows. BattleSimDll attacker stats add those Armament totals for the five selected heroes and leave IGG hero skills to the live engine. |
| `js/app.js` | UI: one-tap stat presets, formations, wounded/dead results, Heroes & Armaments, calibration log, walk-time tab. |
| `assets/` | Nerf'd Warbook logo and banner, sized for the simulator header. |
| `tests/battle-engine.test.mjs` | Node tests (`npm test`). |
| `tests/lords-sim-client.test.mjs` | Maps the December 24 field-fight inputs to BattleSimDll and converts the known loss totals. |
| `tests/heroes-armaments.test.mjs` | Scout profile import, Armament totals, Nerf’s mix-hero scenario, lineup optimizer, and BattleSimDll attacker stats from imported per-hero Armaments. |
| `scripts/build-standalone.js` | Rebuilds the single-file HTML (`npm run build`). |

## Verified facts the engine uses
- Base ATK/DEF/HP/speed per troop and tier: Lords Mobile Wiki, Troop Attributes table.
- Counter triangle: **Infantry beats Ranged, Ranged beats Cavalry, Cavalry beats Infantry**; every soldier type also beats Siege.
- Lineup hit order (front → back): Inf Phalanx Inf→Cav→Rng→Siege · Rng Phalanx Rng→Inf→Cav→Siege · Cav Phalanx Cav→Rng→Inf→Siege · Inf Wedge Inf+Rng→Cav→Siege · Rng Wedge Rng+Cav→Inf→Siege · Cav Wedge Cav+Inf→Rng→Siege.
- Army % stacks additively onto typed % (1370% + 409% = 1779%).
- 40 s battle, 1 s first attack then 3 s cooldown → 14 waves.
- Attacker casualty split defaults to **60% wounded / 40% dead**, from two real rally reports (225,600 / 150,400 and 808,792 / 548,169 ≈ 59.6 / 40.4). Wonder and Castle rallies are not a separate measurement. This is an estimate, not IGG's formula.
- Default attacker preset is **Nerf's Mix (Sep 2026, Leader Deployed)**. Ratios are labeled **Inf : Rng : Cav**. 569 is 5:6:9 (25% / 30% / 45%).

## Combat engine
The Simulator tab defaults to the live BattleSimDll server. If that server fails, the page shows an error and does not silently substitute the old JS formula. Choose **Legacy JS estimate (offline, not IGG)** to run the previous model on purpose.

Scout profile import (paste, `.json` upload, or `#profile=` link) keeps each hero’s Armament. For BattleSimDll, attacker stats are Boost Info plus the Armament totals of the five selected lineup heroes. Hero battle-skill percentages are not added on that path, because the live engine applies IGG’s skill table itself. Defender heroes can be entered in BattleSimDll extras and are sent to the live engine.

Suggest best 5-hero lineup keeps realistic rally comps, hard-excludes Don Guapo on Wonder fights, and ranks the remaining candidates with BattleSimDll when that engine is selected. A saved hero level of 0 does not turn skills off. A saved grade of 0 is ranked as Common, matching live BattleSimDll, and is not treated as Gold. Don Guapo and Tracker stay selectable by hand.

A saved Scout profile can be loaded by opening a simulator `#profile=` link that already contains the profile JSON. The public simulator does not fetch `https://onlylords-warbot-relay.fly.dev/api/profile` and does not embed a guild room code.

## Legacy JS approximations (all tunable in the app's "Model Assumptions" drawer)
These knobs apply to the offline JS estimate. Counter bonus 1.5×, countered penalty 0.75×, DEF factor 4, HP weight 1.0, damage scale 1.0, morale break 100% (off), walkback warning 60%, attacker wounded 60%, infirmary beds shared proportionally. The JS model does not replace BattleSimDll.

## Dev
```
npm test          # engine, heroes/armaments, i18n, wonder, and BattleSimDll client tests
npm run build     # regenerate the standalone HTML after editing
```
