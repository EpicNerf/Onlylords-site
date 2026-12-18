# OnlyLords — Punchlist (Phase 1 → Phase 5)

Updated 2026-12-18. Phase 2 is in the simulator: Sep 2026 mix is the default attacker preset, Jun 2026 Cav blast and a neutral/equal preset are one tap, 569 and 20/30/50 Walkback sit with the other Inf : Rng : Cav ratios, and attacker losses default to a 60% wounded / 40% dead estimate from two real rally reports. The Nerf'd Warbook logo and banner are in `simulator/assets/`. The welcome page is unchanged.

## NEEDS — to calibrate and publish Phase 1 (in priority order)

## NEEDS — to calibrate and publish Phase 1 (in priority order)

1. **Publish access for `epicnerf.github.io/Onlylords-site`.** Either connect GitHub here (so I can open a pull request into `epicnerf/Onlylords-site`), or I hand you the files and you upload them in the GitHub app/site.
   - Decide where it lives: `/simulator/` with a button on the current welcome page (my suggestion), or replace the welcome page.
2. **5–10 real battle reports** (screenshots are fine). For each one I need:
   - Attacker troops by type/tier, formation, and the stat screen (or the lead's typed + army ATK/DEF/HP %).
   - Defender troops by type/tier, formation, stats if scouted, infirmary capacity, and wounded before the hit.
   - Result: win or walkback, losses on both sides, defender wounded vs dead.
   - A mix helps most: a clean win, a burn, a walkback, a countered hit, and a mirror hit. These tune the counter bonus, damage scale and DEF factor. Until then, results are directional estimates, not exact numbers.
3. **Your current war profile** for the default preset. Done for Phase 2: Sep 2026 leader-deployed mix is the default, and Jun 2026 Cav blast is a preset. Oct 2025 Cav screenshots stay available. Skins, artifacts and familiars are still manual toggles.
4. **Confirm the ratio presets.** 311 / 424 / 442 stay Inf : Rng : Cav. Phase 2 adds 569 (5:6:9 = 25/30/45) and 20/30/50 Walkback in that same order.
5. **Confirm two infirmary rules.** (a) Attacker rally losses are not all dead. Two reports landed on about 60% wounded / 40% dead, which is now the default estimate and still adjustable (Wonder vs Castle is not separately measured). (b) When the infirmary fills, which tiers get the beds first? Still unverified — default remains shared proportionally.
6. **Reset the Discord bot token** that was pasted in chat #2 ("Cavalry Strategy Optimization"). The share link is public. Do it in the Discord Developer Portal before Phase 4, then delete that share link.

## WANTS — nice-to-haves for Phase 2–5

- **Phase 2 · Smart Scout:** 10–20 scout-report screenshots straight from your phone (different screens, plus a couple in dark/odd lighting) to tune OCR auto-fill.
- **Phase 2 · Wall heroes and familiars:** which wall heroes and familiars your targets usually run, so they can be added as stat sources.
- **Phase 3 · Guild profiles:** a member template (name, main troop type, typed/army stats, infirmary capacity, usual formation). Also: browser-only profiles first, or a shared online list everyone sees?
- **Phase 3 · Gear BIS:** the `LM_BIS_Blasts.xlsx` file (only partly filled in chat 08), if you still have it.
- **Phase 4 · Discord bot hosting:** pick a host for the always-on bot (Railway, Fly.io, Render or a small VPS, about $0–5/month), which server/channel it watches, and who can use @mine claims.
- **Phase 5 · Side tools order:** artifact-coin tracker, hero medal calendar, troop-count estimator (ArmyCalc-style), skin checklist, migration checklist. Which first?
- **Branding:** Nerf'd Warbook logo and banner are on the simulator. The welcome page banners are untouched.
- **Walk-time tab:** a couple of real launch timers with tile distances (and the slowest troop if you know it) to sanity-check the reader.

## Known limits (honest)
- IGG doesn't publish the battle formula. The engine is a transparent approximation that gets better with each logged report.
- Hero squad damage, wall heroes, traps/walls, familiar active skills, mana troops and rally debuffs are not modeled in v1.0.
- Manual input only: no game hooking, no live data, no account automation.
