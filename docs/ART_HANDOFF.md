# Art handoff: silhouette and character design

Read this first in a new art-focused session. Written after Session 19 (see `docs/DEVLOG.md`). The director approves every step; do not skip ahead.

## Where things stand
| Step (master pipeline) | Status |
|---|---|
| 1. Silhouette approval | **Approved** by the director (25 units + 5 faction commanders). Do not change approved shapes without a specific technical reason. |
| 2. Faction design | Done within the silhouettes (faction language, see below). |
| 3. Colour pass | **Done, awaiting director approval of the palette** (`docs/art/colour-*.png`, decision BV-22). |
| 4. Animation | Not started. The battle still uses the placeholder part-based rig (`src/render/SoldierRig.ts`); the art is not wired into it. |
| 5 to 8. Battlefield, mobile, performance, final approval | Not started. |

## Reference hierarchy (BV-21)
1. **Master:** `docs/art/stick-war-reference-art-bible.webp` (visual source of truth), plus `docs/directives/MASTER_ART_DIRECTION.md`.
2. Faction silhouette sheets (`docs/art/faction-*.png`, colour: `docs/art/colour-faction-*.png`).
3. Class comparison (`docs/art/class-comparison.png`).
4. Battlefield-scale reference (`docs/art/silhouette-battlefield-scale.png`).
On a conflict the latest explicit director decision wins for gameplay and roster; otherwise the master's visual identity holds. Never silently discard or reinterpret approved material. The latest director brief for this work is `docs/directives/SILHOUETTE_REFINEMENT_AND_FACTION_IDENTITY.md`.

## Hard rules from the director
- Original designs only; nothing copied from Stick War art or other games' characters.
- Human factions (Tagalog, Pintado, Moro, Cordillera) must look human: **no tails, no horn-like ornaments**. Weapons must read as weapons.
- Silhouette-first and readable at about 75 px for a standard soldier; Heavy larger; Tikbalang taller; Kapre giant; Manananggal in the upper lane; nothing thinner than about 3 px at battle scale (`npm run art:readability`).
- Class (Infantry, Archer, Spearman, Heavy, Support) and faction must read from shape alone, without colour or labels.
- Do not change unit IDs, `src/data/*.json`, combat, deployment, the battle camera or layout. Do not invent abilities or stats.
- Do not add final textures or tattoo/weave patterns until the director asks.
- Faction accent colours beyond the six master colours are **proposals**; flag them, do not treat them as approved.
- Push to `main` (standing instruction), after `npm run check` and the smoke test pass.

## Faction language (as approved)
- **Tagalog:** upright, symmetric, flared tunic, hexagonal kalasag, salakot/putong, kampilan.
- **Pintado:** forward lean, bare limbs, long hair or top-knot with headbands (no crown shapes), one shoulder plate, bolo/sword.
- **Moro:** slender, long layered robes, turbans, kris/barong, round bossed shields, crescents.
- **Cordillera:** stocky, short-legged, hourglass shields, head-axes; Aristocrat has a kadangyan-style hornbill-beak headdress (Ifugao museum records); the Cordillera Commander design is an assumption (no source found).
- **Aswang:** hunched, asymmetric, non-human; Manananggal wings, Tikbalang horse head, Kapre giant, Mangkukulam floating hooded sorcerer.

## Files and commands
| What | Where |
|---|---|
| All figure shapes, colour roles, palettes | `tools/art/figures.mjs` (`FIGURES`, `PALETTES`, `svgFor`) |
| Silhouette sheets and SVGs | `tools/art/silhouettes.mjs` writes `public/art/silhouettes/*.svg`, `docs/art/*.png` |
| Colour SVGs and sheets | `tools/art/colour.mjs` writes `public/art/colour/*.svg`, `docs/art/colour-*.png` |
| Thin-part measurement | `tools/art/readability.mjs` |
| In-game viewer | `src/scenes/SilhouetteScene.ts` (menu button SILHOUETTES: zoom, CROWD, COLOUR / INK) |
| Tests | `src/sim/battle/silhouettes.test.ts` (files exist, ink-only, palette-only, distinct, sizes) |

```bash
CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run art:silhouettes
CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run art:colour
npm run check
```
Unit IDs live in `src/data/units.json`; the commander unit is `commander` (Tagalog art), with `commander_<faction>` as art-only variants. Previous versions of revised figures are kept in `docs/art/previous*/` for before/after sheets.

## Open decisions for the director
1. Approve or change the faction accent colours (Pintado orange, Cordillera rust + blue shields, Aswang purple/magenta, Moro light-green rim) in `docs/art/colour-palette.png`.
2. Pintado Spearman: spear and ponytail still thin (12% under 3 px).
3. Kapre weapon: data and brief say ironwood trunk/spear; the master image shows a club.
4. Which commander the player gets (by army faction or chosen in the menu); `commander` currently uses Tagalog art.
5. Special class per faction ("Special TBD" in the master) is undefined; nothing designed.
6. How the coloured art reaches the battle (static sprites with code motion versus real frame animation), and whether to use an image-generation tool such as SpriteCook or Agent Sprite Forge (needs the director's account; a small test at 75 px on the phone is the proposed way to decide).
7. Real Aswang strength and matchup multipliers are gameplay decisions, not art; leave them.

## Working method that has worked
Make a change, regenerate the sheets, look at them at battle scale, show before and after, wait for approval. Report honest limits (what looks weak at 75 px) instead of polishing silently.
