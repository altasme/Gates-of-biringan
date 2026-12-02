# Art and campaign-map handoff

Read this first in a new art-focused session. Updated after Session 32 (see `docs/DEVLOG.md`): the director has decided to **redesign the campaign map** (next section). The director approves every step; do not skip ahead.

## Where things stand
| Step (master pipeline) | Status |
|---|---|
| 1. Silhouette approval | **Approved** by the director (25 units + 5 faction commanders). Do not change approved shapes without a specific technical reason. |
| 2. Faction design | Done within the silhouettes (faction language, see below). |
| 3. Colour pass | **Palette approved** (BV-23). No faction outline; faction identity is carried by detailed clothing and weapons (BV-28, `docs/art/detail-pass.png`), awaiting review. |
| 4. Animation | **Done, awaiting review** (BV-27; walk rebuilt as a speed-synced charge, BV-32): real frames (idle 4, walk 8, attack 6, hit 2, death 6) for all 25 units and 5 commanders, wired into the battle (`src/render/UnitSprite.ts`). Sheets: `docs/art/animation-<faction>.png`; viewer ANIMATE toggle. |
| 5. Battlefield | **First pass, awaiting approval** (BV-29): dusk backdrop, earth path, kuta and Gates of Biringan (`docs/art/battlefield.png`). UI art pass and title screen in the same decision. |
| 6 to 8. Mobile test on a real phone, performance, final approval | Not started; needs the director's device. |

## NEW: campaign map redesign (director's decision, after the first slice)
**Update:** the director has issued the full brief (`docs/directives/CAMPAIGN_OVERWORLD_TASK.md`: a Civilization-style world with squads, settlements, economy, turns, fog) and the **map art is done in this art chat**. The rules, data model and placeholder renderer are planned in `docs/CAMPAIGN_REDESIGN_PLAN.md` (awaiting the director's review); its section 6 is the texture-pack interface this chat draws to. Nothing of the new overworld is built yet.
The first playable campaign map (Phase 3, BV for Session 31) was built with **placeholder design**. The director is redesigning it; this chat owns the redesign (layout, look, rules the director chooses). Do not treat anything below as final, and do not start Phase 4 (economy) or the siege battles: both come later, in the director's order (Phase 3 first, then the siege battles).

**What exists now (all placeholder, change freely once the director decides):**
| What | Where |
|---|---|
| Map data: 12 hexes (odd-r, 4 columns by 3 rows, west to east), ids, English placeholder names, terrain, owner, Aswang garrison in regiments of each Aswang unit, the win hex (`gate`), the start army (soldiers per unit, plus the Commander), moves per turn (1) | `src/data/campaign.json` |
| Pure rules: adjacency from hex distance, `moveArmy`, `endTurn`, capture, `battleSetup` (army to a field battle: groups of the roster number, a smaller last group, the Commander; garrison to enemy regiments; the Aswang Lord leads), `survivorsOf`, `applyBattleResult` (dead soldiers gone, Cohesion +10 win / -20 loss, a win takes the hex, a defeat destroys the army), win and loss | `src/sim/campaign/CampaignSim.ts`, `types.ts` |
| Tests | `src/sim/campaign/CampaignSim.test.ts`, `src/platform/CampaignSave.test.ts`; the smoke test (`tools/smoke.mjs`, "campaign" step) uses the ids `home`, `rice-fields`, `haunted-plain` and 12 hexes: **update it if you change them** |
| Map screen | `src/scenes/CampaignScene.ts` (baked hex textures, army token, MOVE / ATTACK, END TURN, MENU, NEW CAMPAIGN); the main menu button is `CAMPAIGN` |
| Battle launch and return | `FieldScene` takes `{ setup, request }` and ends a campaign battle with CONTINUE, which starts `Campaign` with `{ result }` |
| Saves | autosave after every move, turn and battle through `SaveManager` (3 rolling slots; manual-slot screen not built); the state carries `v: 1`, so **a change to the saved shape needs a version bump and a migration** (`src/sim/core/save.ts`) |

**Rules that must keep holding:** the sim stays pure TypeScript (no Phaser, no DOM, lint enforces it); draw static shapes as baked textures (`src/ui/bake.ts`), never as Graphics redrawn every frame (that was the cause of the phone lag); keep the interface inside the phone's safe area (`index.html`); the master spec says Release 0.5 has about 12 hexes (SPEC 5.1, 7.3), the full campaign about 30.

**Decisions the director still owes (ask, do not assume):** the map layout and the hex names (cultural names go through the validation in SPEC 3.6); terrain effects (SPEC 5.3 has Cordillera and Moro terrain traits); which hexes the Aswang hold and how strong each garrison is; the number and start of the player's armies; movement limits beyond one hex a turn; what happens to a defeated army (SPEC 4.2: withdrawing armies retreat to an adjacent owned hex); recruitment and income (Phase 4); Aswang movement and Taint (Phase 5); settlements; the win and loss conditions; whether the map gets its own art pass in the master art bible's style (Art Bible section 8 is the battlefield, not the map).

**Other things that changed in the game since the art handoff was first written (so the art matches):** the orders are HOLD / CHARGE / RETREAT (RETREAT makes units turn around and run to the base; the battle goes on); against the Aswang the battle is won by killing the Aswang Lord at the gate, who is drawn with the Aswang Commander figure until he gets his own art (BV Field Battle); Command starts at 3, builds slowly, better units cost more and kills add Command; the lane is 3600 units long; the interface is baked textures; HIGH and LOW picture quality exist (Settings, device test); Gate A is passed.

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
- Clothing and weapon detail is approved in direction (BV-28); woven stripes on Cordillera cloth are part of it. Pintado tattoos are added (BV-31); no other faction gets skin patterns unless the director asks.
- No faction-coloured outline (director).
- All faction accents in `PALETTES` are approved (BV-23, BV-40). Any new colour is a proposal: add it to `proposed` in `colour.mjs` so the palette sheet stars it, and to the allowed list in `silhouettes.test.ts`.
- **Always merge to `main`** (director, standing instruction): after `npm run check` and the smoke test pass (the smoke test needs `npm run preview` running on port 4173), merge the latest `main` in, re-run the checks, and push to `main` as well as the session branch.

## Faction language (to the director's roster references, BV-38)
All human units: black figures in a deep forward lunge, headband or turban with tails streaming behind, embroidered vest with belt and apron, weapon thrust forward (`hero()` in `figures.mjs`).
- **Tagalog** (`docs/art/reference-tagalog.webp`): red headband, maroon vest, gold-and-red baldric; curved blade, bow, spear, round shield, ring staff, sun banner.
- **Pintado** (`reference-pintado.webp`): wild streaming hair and red headband, red vest with crossed gold straps, gold apron, patterned capes, heater shield, sun staff, feathers; tattooed limbs (BV-31).
- **Moro** (`reference-moro.webp`): green or gold turbans, long tunics with gold sashes; straight sword, low spear, great axe, crescent staff and banner.
- **Cordillera** (`reference-cordillera.webp`): orange, red and gold headbands, woven red vests; bolo, javelin, pike, great axe, spiral staff, green robe.
- **Aswang (to the director's reference, BV-37; `docs/art/aswang-reference.webp`):** solid black bodies, glowing magenta eyes, purple bat wings and magic, gold horse head on the Tikbalang. Corrupted Soul knuckle-walking ghoul, Manananggal winged severed torso with flowing hair, Tikbalang runner with spear, Kapre hunched brute with the knotted club, Mangkukulam hooded caster with a flame staff, Aswang Lord winged horned demon (wings are its commander mark). Side view only; no attack effects until the director asks. Organic tools in `figures.mjs`: `taper`, `bez`, `claw`, `fur`, `tatters`, `batWing`, `eyes`.

## Files and commands
| What | Where |
|---|---|
| All figure shapes, colour roles, palettes, detail layer, pose rig | `tools/art/figures.mjs` (`FIGURES`, `PALETTES`, `svgFor`, `frameSvg`) |
| Animation clips (poses per clip, attack style per unit) | `tools/art/anim.mjs` |
| Frame atlases | `tools/art/sprites.mjs` writes `public/art/units/<id>.webp/.json` and `src/render/unitArt.json` |
| Animation review sheets | `tools/art/animsheet.mjs` writes `docs/art/animation-<faction>.png` |
| Battlefield layers and bases | `tools/art/battlefield.mjs` writes `public/art/battlefield/*.svg`, `docs/art/battlefield.png` |
| In battle | `src/render/UnitSprite.ts`, `src/render/unitArt.ts`, `src/render/battlefield.ts`; UI look in `src/ui/theme.ts` |
| Battle screenshots for review | `tools/battle-shots.mjs` (against `npm run preview`) |
| Silhouette sheets and SVGs | `tools/art/silhouettes.mjs` writes `public/art/silhouettes/*.svg`, `docs/art/*.png` |
| Colour SVGs and sheets | `tools/art/colour.mjs` writes `public/art/colour/*.svg`, `docs/art/colour-*.png` |
| Thin-part measurement | `tools/art/readability.mjs` |
| In-game viewer | `src/scenes/SilhouetteScene.ts` (menu button SILHOUETTES: zoom, CROWD, COLOUR / INK) |
| Tests | `src/sim/battle/silhouettes.test.ts` (files exist, ink-only, palette-only, distinct, sizes) |

```bash
CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run art:silhouettes
CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run art:colour
CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run art:sprites      # after any figure or clip change
CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome QUALITY=low npm run art:sprites   # the LOW quality set too
CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run art:animsheet
CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run art:battlefield
npm run check
```
Unit IDs live in `src/data/units.json`; the commander unit is `commander`, drawn in battle as `commander_<army faction>` (BV-25). Previous versions of revised figures are kept in `docs/art/previous*/` for before/after sheets.

## Open decisions for the director
1. Review the detail pass (`docs/art/detail-pass.png`, colour sheets) and the animation (`docs/art/animation-*.png`, viewer ANIMATE, battle).
2. Approve or change the battlefield, title screen and UI art (BV-29).
3. Review the human factions drawn to the references (BV-38, `docs/art/human-reference.png`), the Aswang (BV-37, `docs/art/aswang-redesign.png`) and the charging advance (BV-32).
3b. Kalinga Sharpshooter throws a javelin (BV-40); spears share one pointed head; flags are drawn by `flagArt()` in `figures.mjs` for banners and fort towers.
4. Special class per faction: deferred (BV-26).
5b. Aswang attack effects from the reference (glowing tongue, magic spiral, ground-slam dust, dash streaks): not yet (BV-37).
5. Phone test at battle scale on the director's device (pipeline step 6); texture memory per battle is about 50 MB with the test armies.
6. Real Aswang strength and matchup multipliers are gameplay decisions, not art; leave them.

## Working method that has worked
Make a change, regenerate the sheets, look at them at battle scale, show before and after, wait for approval. Report honest limits (what looks weak at 75 px) instead of polishing silently.

## Note: settlements on the overworld
Settlements now exist as data (`src/sim/campaign/state.ts`). The village marker in `WorldScene.drawMarkers()` is a placeholder circle with a house; the art chat can replace it per tier (Small Village, Large Village, Town, City, Capitol). Building icons are not needed yet (the panel is text and buttons).

