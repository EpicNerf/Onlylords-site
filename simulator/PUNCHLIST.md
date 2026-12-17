# OnlyLords — Punchlist (Phase 1 → Phase 5)

Updated 2026-12-16 (PT). Phase 1 simulator is built and tested locally; it is **not published yet**.

## NEEDS — to calibrate and publish Phase 1 (in priority order)

1. **Publish access for `epicnerf.github.io/Onlylords-site`.** Either connect GitHub here (so I can open a pull request into `epicnerf/Onlylords-site`), or I hand you the files and you upload them in the GitHub app/site.
   - Decide where it lives: `/simulator/` with a button on the current welcome page (my suggestion), or replace the welcome page.
2. **5–10 real battle reports** (screenshots are fine). For each one I need:
   - Attacker troops by type/tier, formation, and the stat screen (or the lead's typed + army ATK/DEF/HP %).
   - Defender troops by type/tier, formation, stats if scouted, infirmary capacity, and wounded before the hit.
   - Result: win or walkback, losses on both sides, defender wounded vs dead.
   - A mix helps most: a clean win, a burn, a walkback, a countered hit, and a mirror hit. These tune the counter bonus, damage scale and DEF factor. Until then, results are directional estimates, not exact numbers.
3. **Your current war profile** for the default preset. Screenshots of the stats screen for Inf, Ranged and Cav ATK/DEF/HP (base and with event buffs), Army ATK/DEF/HP, and what your skins, artifacts and familiars add. The saved preset uses your Oct 2025 Cav numbers (+367% / +1154% ATK).
4. **Confirm the ratio presets.** I set 311 / 424 / 442 as Inf : Ranged : Cav (424 = 40% Inf, 20% Ranged, 40% Cav). Tell me if your guild means a different order.
5. **Confirm two infirmary rules.** (a) Do attacker losses in a rally all die, or do some come home wounded? (Default: all die.) (b) When the infirmary fills, which tiers get the beds first? (Default: shared proportionally.) One battle report with an infirmary overflow answers both.
6. **Reset the Discord bot token** that was pasted in chat #2 ("Cavalry Strategy Optimization"). The share link is public. Do it in the Discord Developer Portal before Phase 4, then delete that share link.

## WANTS — nice-to-haves for Phase 2–5

- **Phase 2 · Smart Scout:** 10–20 scout-report screenshots straight from your phone (different screens, plus a couple in dark/odd lighting) to tune OCR auto-fill.
- **Phase 2 · Wall heroes and familiars:** which wall heroes and familiars your targets usually run, so they can be added as stat sources.
- **Phase 3 · Guild profiles:** a member template (name, main troop type, typed/army stats, infirmary capacity, usual formation). Also: browser-only profiles first, or a shared online list everyone sees?
- **Phase 3 · Gear BIS:** the `LM_BIS_Blasts.xlsx` file (only partly filled in chat 08), if you still have it.
- **Phase 4 · Discord bot hosting:** pick a host for the always-on bot (Railway, Fly.io, Render or a small VPS, about $0–5/month), which server/channel it watches, and who can use @mine claims.
- **Phase 5 · Side tools order:** artifact-coin tracker, hero medal calendar, troop-count estimator (ArmyCalc-style), skin checklist, migration checklist. Which first?
- **Branding:** the logo/banner files you want on the simulator page (the welcome page banners can be reused).
- **Walk-time tab:** a couple of real launch timers with tile distances (and the slowest troop if you know it) to sanity-check the reader.

## Known limits (honest)
- IGG doesn't publish the battle formula. The engine is a transparent approximation that gets better with each logged report.
- Hero squad damage, wall heroes, traps/walls, familiar active skills, mana troops and rally debuffs are not modeled in v1.0.
- Manual input only: no game hooking, no live data, no account automation.
